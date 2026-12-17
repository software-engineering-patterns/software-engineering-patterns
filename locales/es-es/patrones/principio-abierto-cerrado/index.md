---
title: Principio abierto-cerrado
slug: principio-abierto-cerrado
category: principles
kind: principle
summary: Diseña los módulos para que puedas agregar comportamiento nuevo escribiendo código nuevo, en lugar de editar código que ya funciona y del que depende otro código.
aliases:
  - OCP
  - Principio abierto/cerrado
  - Open-Closed Principle
  - Open/Closed Principle
tags:
  - solid
  - extensibility
  - polymorphism
  - object-oriented-design
related:
  - variaciones-protegidas
  - estrategia
  - plugin
  - reemplazar-condicional-con-polimorfismo
  - switches-repetidos
  - principio-de-sustitución-de-liskov
  - principio-de-inversión-de-dependencias
  - no-vas-a-necesitarlo
---
# Principio abierto-cerrado

## Resumen

El Principio abierto-cerrado (OCP, por sus siglas en inglés) dice que un módulo de software debería estar abierto a la extensión y cerrado a la modificación. Cuando los requisitos crecen en una dirección predecible, como un método de pago nuevo, un tipo de descuento nuevo o un formato de exportación nuevo, deberías poder soportarlos agregando una pieza de código nueva, sin volver a abrir y volver a probar el módulo que ya funciona. La herramienta que lo hace posible es una abstracción colocada exactamente donde se espera la variación.

## Enunciado

Bertrand Meyer introdujo el principio en *Object-Oriented Software Construction* (1988): los módulos deberían estar a la vez abiertos y cerrados. Un módulo está abierto si todavía puedes extenderlo, por ejemplo agregando campos u operaciones. Está cerrado si está disponible para que otros módulos lo usen, con una descripción estable y bien definida.

La redacción de Robert C. Martin, que es la que la mayoría cita hoy, es:

> Software entities (classes, modules, functions, etc.) should be open for extension, but closed for modification. (Las entidades de software, como clases, módulos y funciones, deberían estar abiertas a la extensión pero cerradas a la modificación.)

Es la «O» de SOLID.

## Origen

El problema de Meyer era la tensión entre la reutilización y la evolución. Una vez que un módulo de biblioteca se publica y otros equipos compilan contra él, cambiarlo es caro y arriesgado: puede que cada cliente necesite recompilarse, volver a probarse o corregirse. Sin embargo, los requisitos siguen creciendo. La respuesta de Meyer fue la [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) de implementación: deja intacta la clase publicada y crea una subclase que agregue lo que necesitas. El original se queda cerrado; la jerarquía se queda abierta.

Martin volvió sobre el principio en un artículo de 1996 en *C++ Report*, «The Open-Closed Principle», y más tarde en *Agile Software Development* (2002) y *Clean Architecture* (2017). Su versión mueve el mecanismo de heredar la implementación a depender de interfaces abstractas. El código cliente depende de una abstracción; el comportamiento nuevo llega como implementaciones nuevas de esa abstracción. Este «OCP polimórfico» es la forma que usa hoy la mayoría de quienes programan, y funciona igual de bien con interfaces y tipos de función de TypeScript que con clases base abstractas.

Craig Larman enmarcó después una idea muy relacionada como las [Variaciones protegidas](../variaciones-protegidas/): identifica los puntos de variación o inestabilidad previstos y envuélvelos en una interfaz estable. Presenta el OCP como esencialmente otra expresión del mismo principio.

## Explicación

El OCP es un enunciado sobre el coste del cambio. Editar un módulo que funciona tiene costes más allá de la edición misma: tienes que entender el código existente, evitar romper a sus otros llamadores, volver a ejecutar y quizá reescribir sus pruebas, y volver a desplegar todo lo que lo incluye. Si agregas un caso nuevo a una sentencia `switch` en una función central de precios, cada llamador de esa función ahora ejecuta código cambiado. Si agregas una clase nueva que implementa una interfaz existente, nada de lo que ya funciona cambió en absoluto.

El principio trata de la dirección. Ningún módulo puede estar cerrado contra todos los cambios posibles, y Martin es explícito al respecto: el cierre debe ser estratégico. Eliges los tipos de cambio que quieres absorber a bajo coste, pones una abstracción en ese punto y aceptas que otros tipos de cambio seguirán requiriendo modificación. Un motor de impuestos podría estar abierto a jurisdicciones nuevas y cerrado contra ellas, y a la vez estar completamente abierto a la modificación cuando cambia todo el concepto de factura.

Tres ideas hacen funcionar el OCP en la práctica:

- **Una abstracción en el punto de variación.** Una interfaz, un tipo de función, una [unión discriminada](https://en.wikipedia.org/wiki/Tagged_union) con un registro o una tabla de configuración. El cliente depende de ella, no de las variantes concretas.
- **Un punto de composición.** En algún lugar, a menudo al arrancar la aplicación, las variantes concretas se registran o se inyectan. Este es el único lugar que sí cambia cuando agregas una variante, y debería ser pequeño y aburrido.
- **Sustituibilidad.** Las implementaciones nuevas deben respetar el contrato de la abstracción, o el cliente tiene que empezar a verificar qué variante recibió, lo que lo vuelve a abrir a la modificación. Por eso el OCP depende del [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/).

Hay un límite conocido, el [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem). Los diseños orientados a objetos hacen fácil agregar tipos nuevos (clases nuevas) y difícil agregar operaciones nuevas (cada clase debe cambiar). Los diseños funcionales con uniones etiquetadas hacen fácil agregar operaciones nuevas (funciones nuevas) y difícil agregar tipos nuevos (cada función debe cambiar). El OCP en cualquiera de los dos estilos trata de elegir el eje a lo largo del cual esperas el cambio.

## Ejemplo

Un proceso de pago de comercio electrónico aplica promociones a un carrito. La primera versión hace un switch sobre el tipo de promoción.

```typescript
interface CartLine {
  sku: string;
  category: string;
  quantity: number;
  unitPriceCents: number;
}

interface Cart {
  customerId: string;
  lines: CartLine[];
  couponCodes: string[];
}

type Promotion =
  | { kind: "percent-off-cart"; percent: number }
  | { kind: "buy-x-get-y"; sku: string; buy: number; free: number }
  | { kind: "category-discount"; category: string; percent: number };

// Before: every new promotion type means editing this function.
export function discountCents(cart: Cart, promotions: Promotion[]): number {
  let total = 0;
  for (const promo of promotions) {
    switch (promo.kind) {
      case "percent-off-cart":
        total += Math.round(subtotal(cart.lines) * promo.percent / 100);
        break;
      case "buy-x-get-y": {
        const line = cart.lines.find((l) => l.sku === promo.sku);
        if (line) {
          const groups = Math.floor(line.quantity / (promo.buy + promo.free));
          total += groups * promo.free * line.unitPriceCents;
        }
        break;
      }
      case "category-discount":
        total += Math.round(
          subtotal(cart.lines.filter((l) => l.category === promo.category)) * promo.percent / 100,
        );
        break;
    }
  }
  return total;
}

function subtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
}
```

Marketing lanza una idea de promoción nueva cada pocas semanas. Cada una edita `discountCents`, y el mismo `switch` tiende a aparecer otra vez en el código que describe las promociones en el recibo y en el código que las valida en la pantalla de administración. Ese es el smell de los [Switches repetidos](../switches-repetidos/), y cada copia debe cambiar al mismo paso.

La versión refactorizada pone una abstracción en el punto donde se prevé la variación: la regla de promoción.

```typescript
export interface PromotionRule {
  readonly id: string;
  describe(): string;
  discountCents(cart: Cart): number;
}

export class PercentOffCart implements PromotionRule {
  constructor(readonly id: string, private readonly percent: number) {}
  describe() { return `${this.percent}% off your order`; }
  discountCents(cart: Cart) { return Math.round(subtotal(cart.lines) * this.percent / 100); }
}

export class BuyXGetY implements PromotionRule {
  constructor(
    readonly id: string,
    private readonly sku: string,
    private readonly buy: number,
    private readonly free: number,
  ) {}
  describe() { return `Buy ${this.buy}, get ${this.free} free on ${this.sku}`; }
  discountCents(cart: Cart) {
    const line = cart.lines.find((l) => l.sku === this.sku);
    if (!line) return 0;
    const groups = Math.floor(line.quantity / (this.buy + this.free));
    return groups * this.free * line.unitPriceCents;
  }
}

// The checkout is closed: it knows only the PromotionRule contract.
export class PromotionEngine {
  constructor(private readonly rules: readonly PromotionRule[]) {}

  apply(cart: Cart): { totalDiscountCents: number; applied: string[] } {
    const applied: string[] = [];
    let totalDiscountCents = 0;
    for (const rule of this.rules) {
      const amount = rule.discountCents(cart);
      if (amount > 0) {
        totalDiscountCents += amount;
        applied.push(rule.describe());
      }
    }
    const cap = subtotal(cart.lines);
    return { totalDiscountCents: Math.min(totalDiscountCents, cap), applied };
  }
}
```

Ahora marketing quiere una promoción de fidelización: los clientes recurrentes con un cupón obtienen un importe fijo de descuento en pedidos por encima de un umbral. Agregas una clase y la registras. `PromotionEngine` y las reglas existentes quedan intactos.

```typescript
interface LoyaltyDirectory {
  isReturningCustomer(customerId: string): boolean;
}

export class LoyaltyCoupon implements PromotionRule {
  constructor(
    readonly id: string,
    private readonly code: string,
    private readonly minimumCents: number,
    private readonly amountOffCents: number,
    private readonly loyalty: LoyaltyDirectory,
  ) {}
  describe() { return `${this.amountOffCents / 100} USD off for returning customers`; }
  discountCents(cart: Cart) {
    const eligible =
      cart.couponCodes.includes(this.code) &&
      this.loyalty.isReturningCustomer(cart.customerId) &&
      subtotal(cart.lines) >= this.minimumCents;
    return eligible ? this.amountOffCents : 0;
  }
}

// Composition root: the one place that changes when a rule is added.
declare const loyalty: LoyaltyDirectory;

const engine = new PromotionEngine([
  new PercentOffCart("spring-10", 10),
  new BuyXGetY("socks-3for2", "SOCK-01", 2, 1),
  new LoyaltyCoupon("welcome-back", "THANKYOU", 50_00, 5_00, loyalty),
]);

const result = engine.apply({
  customerId: "c-42",
  couponCodes: ["THANKYOU"],
  lines: [
    { sku: "SOCK-01", category: "apparel", quantity: 3, unitPriceCents: 8_00 },
    { sku: "BOOT-07", category: "footwear", quantity: 1, unitPriceCents: 120_00 },
  ],
});
console.log(result.applied, result.totalDiscountCents);
```

Dos cosas siguen abiertas a la modificación a propósito. La raíz de composición cambia cada vez que se agrega una regla, lo cual está bien porque no contiene lógica. Y la política de acumulación del motor (aquí, un tope en el subtotal) sigue siendo una sola decisión dentro del motor: si marketing después quiere «gana la mejor promoción individual», modificarás el motor. Eso es el cierre estratégico: cerraste el diseño contra los tipos de regla nuevos, el cambio que esperas cada semana, y no contra una política de acumulación nueva, que esperas rara vez.

## Cuándo usarlo

- Llegan con regularidad variantes nuevas del mismo concepto: proveedores de pagos, paqueterías, formatos de archivo, canales de notificación, reglas de precios.
- El mismo `switch` o la misma cadena de `if` sobre un código de tipo aparece en varios lugares y debe mantenerse sincronizada.
- El módulo lo usan otros equipos o se publica como biblioteca, así que modificarlo los obliga a volver a probar o a volver a desplegar.
- Quieres que terceros u otros equipos agreguen comportamiento sin acceso a tu código fuente, como en un sistema de [Plugin](../plugin/).
- Un módulo central es crítico y está bien probado, y quieres que las funcionalidades nuevas lleguen sin ningún riesgo para las rutas existentes.

## Cuándo no usarlo

- Hoy tienes una variante y solo una suposición vaga sobre otras. Construye la versión simple; aplica [No vas a necesitarlo](../no-vas-a-necesitarlo/).
- La variación va por el eje de «operaciones nuevas» y no de «tipos nuevos», por ejemplo muchos informes nuevos sobre un conjunto fijo de tipos de pedido. Un conjunto cerrado de tipos con sentencias `switch` exhaustivas, verificadas por el compilador, puede servirte mejor.
- Eres dueño de todos los llamadores y puedes cambiarlos y desplegarlos juntos en un solo commit. Ahí la modificación es barata.
- La abstracción tendría una sola implementación para siempre, y existe solo para cumplir el principio.
- Al principio de un producto, cuando todavía no sabes qué dimensión variará.

## Cómo aplicar el principio

1. **Encuentra el eje de cambio.** Mira la historia reciente. ¿Qué tipo de solicitud sigue llegando? Martin sugiere esperar a que un cambio de cierto tipo de verdad ocurra una vez, y luego protegerte contra más cambios de ese tipo. Esto coincide con la [Regla de tres](../regla-de-tres/).
2. **Nombra la abstracción por el concepto del dominio**, como `PromotionRule`, `ShippingCarrier` o `ExportFormat`, no por el mecanismo.
3. **Mueve cada variante a su propia implementación.** [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) es la refactorización estándar. En el código funcional, un mapa de claves a funciones a menudo basta.
4. **Mantén pequeño el punto de composición.** Registra las variantes en un solo lugar: una lista en un constructor, un contenedor de inyección de dependencias o un cargador de plugins.
5. **Prueba el contrato.** Escribe una suite de pruebas compartida que cada implementación deba pasar, para que las variantes nuevas no puedan romper las suposiciones del cliente.
6. **Elige una estructura.** La [Estrategia](../estrategia/) intercambia un algoritmo; el [Decorador](../decorador/) apila comportamiento; el [Método plantilla](../método-plantilla/) fija un esqueleto y abre pasos; el [Observador](../observador/) permite que listeners nuevos reaccionen sin cambiar al publicador.

## Mal uso y límites

- **Puntos de extensión especulativos.** Las interfaces, las fábricas y los registros construidos para variaciones que nunca llegan son [Generalidad especulativa](../generalidad-especulativa/). Cuestan tiempo de lectura y hacen más difíciles los cambios simples.
- **Cerrado contra lo equivocado.** Si adivinaste mal el eje de cambio, la abstracción estorba y de todos modos la modificas, ahora en más lugares.
- **Miedo a editar.** El OCP no es una regla contra modificar el código. Las correcciones de errores, las refactorizaciones y los cambios que el diseño nunca pretendió absorber son modificaciones, y eso es normal. Tomado al pie de la letra, «nunca modifiques» produce capas de subclases que se parchean unas a otras.
- **Versiones basadas en herencia.** El mecanismo original de Meyer, heredar la implementación para extenderla, tiende a producir jerarquías profundas y frágiles. Prefiere las interfaces y la composición; ver [Composición sobre herencia](../composición-sobre-herencia/).
- **Abstracciones con fugas.** Si el cliente empieza a preguntar `if (rule instanceof LoyaltyCoupon)`, el módulo ya no está cerrado. Eso normalmente significa una violación del [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/) o una abstracción a la que le falta una operación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las variantes nuevas se publican sin tocar código probado | Capas de abstracción e indirección extra |
| Menor riesgo de regresiones en los módulos centrales | Requiere predecir el eje de cambio, y las predicciones pueden estar equivocadas |
| Habilita los plugins y las contribuciones de otros equipos | El comportamiento queda repartido entre muchas clases pequeñas |
| Elimina los switches de tipo duplicados | Agregar una operación nueva ahora puede tocar cada implementación |
| Las variantes son fáciles de probar de forma aislada | La lógica de composición y registro agrega su propia complejidad |

La tensión central está entre la flexibilidad y la simplicidad. Cada punto de extensión es una apuesta a que llegará un tipo de cambio en particular. Cuando la apuesta sale bien, agregar funcionalidades es barato y seguro. Cuando no, pagaste por una indirección que nadie usa. Haz la apuesta con evidencia: deja que el primer cambio concreto de un tipo te muestre dónde va la costura, y luego cierra el diseño solo contra ese tipo de cambio.

## Patrones relacionados

- [Variaciones protegidas](../variaciones-protegidas/): la generalización de Larman de la misma idea, más allá de las clases.
- [Estrategia](../estrategia/): el patrón estructural más directo para mantener cerrado a un cliente mientras varían los algoritmos.
- [Plugin](../plugin/): el OCP a nivel de despliegue, agregando comportamiento mediante módulos entregados por separado.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): las implementaciones nuevas deben poder sustituirse, o el cierre se rompe.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): hace que el módulo de alto nivel sea dueño de la abstracción que implementan las variantes.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la refactorización que normalmente introduce el OCP en el código existente.
- [Switches repetidos](../switches-repetidos/): el smell que el OCP cura con más frecuencia.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el contrapeso que evita que el OCP se vuelva diseño especulativo.

## Referencias y lecturas adicionales

- Bertrand Meyer, *Object-Oriented Software Construction*, Prentice Hall, 1988; 2.ª edición, Prentice Hall, 1997. El origen del principio.
- Robert C. Martin, «The Open-Closed Principle», *C++ Report*, 1996.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 8, «OCP: The Open-Closed Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, «The Open Closed Principle», The Clean Code Blog, 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/12/TheOpenClosedPrinciple.html>
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004. Presenta las Variaciones protegidas y las relaciona con el OCP.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, «Open-closed principle». <https://en.wikipedia.org/wiki/Open%E2%80%93closed_principle>
