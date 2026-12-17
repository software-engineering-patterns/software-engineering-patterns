---
title: Ancla de barco
slug: ancla-de-barco
category: anti-patterns
kind: anti-pattern
summary: Un componente, una biblioteca o una pieza de hardware que no sirve para nada útil se conserva en el sistema, por lo general por lo que costó adquirirlo o construirlo.
aliases:
  - Ancla
  - Boat Anchor
  - Boatanchor
tags:
  - dependencies
  - technical-debt
  - sunk-cost
  - maintainability
related:
  - flujo-de-lava
  - martillo-de-oro
  - generalidad-especulativa
  - código-muerto
  - no-vas-a-necesitarlo
  - chapado-en-oro
  - infierno-de-dependencias
  - eliminar-código-muerto
---
# Ancla de barco

## Resumen

Un ancla de barco es algo en tu sistema que no hace nada útil y que te cuesta conservar: una biblioteca comercial que nadie llama en serio, un framework que se adoptó y después se abandonó, un motor interno construido para requisitos que nunca llegaron. Se queda porque alguien pagó por él, en dinero o en meses, y quitarlo parece admitir un error. Mientras tanto frena las compilaciones, complica las actualizaciones y confunde a cada desarrollador nuevo que supone que debe importar.

## También conocido como

«Boatanchor», en una sola palabra. El término viene de la radioafición y del hardware de cómputo antiguo: equipo tan obsoleto y pesado que su mejor uso restante es amarrarlo a una cuerda y tirarlo por la borda como ancla. El artículo de Wikipedia sobre el [ancla de barco](https://en.wikipedia.org/wiki/Boat_anchor_(metaphor)) rastrea la metáfora hasta la década de 1950. Brown y sus colegas incluyeron Boat Anchor entre los antipatrones de desarrollo de software en *AntiPatterns* (1998), donde el enfoque está en el software o hardware comprado para un proyecto que resulta no servirle de nada.

## Síntomas

- **Una dependencia con un solo uso trivial.** Una biblioteca grande se importa y se inicializa al arrancar, y una búsqueda de su API encuentra una sola llamada que unas cuantas líneas de código podrían reemplazar.
- **Código de integración que pesa más que el uso.** Existen adaptadores, mapeadores, archivos de configuración, verificaciones de salud y fixtures de prueba para un componente cuyo trabajo real es diminuto.
- **Renovaciones de licencia que nadie puede justificar.** Finanzas pregunta qué compra la cuota anual, y montar la respuesta lleva una reunión.
- **«Podríamos necesitarlo» como argumento principal.** La defensa para conservarlo es un escenario futuro, nunca uno actual.
- **Bloqueadores de actualizaciones.** El componente fija un runtime, un framework o una dependencia transitiva antiguos, y cada actualización mayor empieza con «primero tenemos que encargarnos del motor».
- **Confusión en la incorporación.** Los desarrolladores nuevos pasan tiempo aprendiendo un subsistema y después descubren que nada importante lo usa.
- **Un proyecto con nombre en la historia.** Hubo un trimestre, un equipo o una partida de presupuesto para él, que es exactamente por lo que nadie quiere llamarlo un fracaso.

## Causas

- **Comprar antes de entender la necesidad.** Se compra o adopta una herramienta a partir de una demo, de la presentación de un proveedor o de una decisión ejecutiva, antes de que el equipo haya validado que encaja. Brown y sus colegas enfatizan este camino: tecnología adquirida sin una evaluación adecuada.
- **Ingeniería especulativa.** Alguien construye un sistema general de plugins, un motor de flujos de trabajo o un motor de reglas para requisitos que se esperan pero nunca llegan. Esto es [Generalidad especulativa](../generalidad-especulativa/) a escala de componente, y lo opuesto de [No vas a necesitarlo](../no-vas-a-necesitarlo/).
- **Requisitos que cambiaron.** El componente de verdad se necesitaba para un plan que después se canceló o simplificó.
- **El razonamiento del coste hundido.** Cuanto más se gastó, más difícil es quitarlo. La falacia del [coste hundido](https://en.wikipedia.org/wiki/Sunk_cost) dice que el gasto pasado no debería afectar una decisión que mira hacia adelante, pero la afecta.
- **Propiedad política.** La persona que impulsó el componente sigue ahí, o la ascendieron, y quitarlo se lee como una crítica.
- **Ningún inventario de dependencias.** Sin revisiones regulares, los componentes sin usar nunca salen a discusión.

## Consecuencias

- **Coste directo.** Cuotas de licencia, hospedaje, contratos de soporte y la infraestructura que el componente necesita para ejecutarse.
- **Lastre de mantenimiento.** Los parches de seguridad, los cambios de versión y las correcciones de compatibilidad se le tienen que aplicar a algo que no entrega nada. Cada dependencia transitiva que trae amplía tu superficie de ataque y contribuye al [Infierno de dependencias](../infierno-de-dependencias/).
- **Compilaciones y arranques más lentos.** Los componentes grandes se cargan, se inicializan y se calientan los necesites o no.
- **Arquitectura engañosa.** Los diagramas muestran el componente como central; los desarrolladores nuevos creen que el sistema es más complejo de lo que es.
- **Evolución bloqueada.** Las actualizaciones de la plataforma esperan a un componente que nadie usa.
- **Coste de oportunidad.** El tiempo que se pasa cuidando el ancla es tiempo que no se pasa en trabajo útil.

El ancla de barco está cerca de otras dos entradas. Con el [Flujo de lava](../flujo-de-lava/), el problema es la incertidumbre: el equipo no sabe si el código se usa, así que lo conserva por miedo. Con un ancla de barco, el equipo por lo general sabe que la cosa no está aportando y la conserva de todos modos, por apego a su coste. Y mientras que un [Martillo de oro](../martillo-de-oro/) es una herramienta que se usa para todo, un ancla de barco es una herramienta que no se usa para nada. El mismo componente puede pasar de uno a otro: el martillo de ayer, una vez que el equipo deja de creer en él, se convierte en el ancla de hoy.

## Ejemplo

Un equipo de comercio electrónico licenció hace tres años un motor comercial de reglas de negocio para admitir «promociones dinámicas a cargo de marketing». Marketing nunca adoptó la herramienta de autoría. Hoy el motor evalúa exactamente una regla: envío gratis por encima de un umbral. Esto es lo que se necesita para mantener esa regla funcionando. El SDK del proveedor se muestra solo como declaraciones de tipos.

```typescript
// Vendor SDK surface (abbreviated)
declare class RuleEngineClient {
  constructor(options: { licenseKey: string; endpoint: string; warmUp: boolean });
  connect(): Promise<void>;
  evaluate(ruleSet: string, facts: Record<string, unknown>): Promise<{ fired: string[]; outputs: Record<string, unknown> }>;
  ping(): Promise<boolean>;
}

declare const config: { rules: { licenseKey: string; endpoint: string } };

interface Cart { customerId: string; subtotalCents: number; destinationCountry: string }

// Maps carts into the engine's "fact" model and back.
class RuleFactMapper {
  toFacts(cart: Cart): Record<string, unknown> {
    return {
      "cart.subtotal": cart.subtotalCents / 100,
      "cart.country": cart.destinationCountry,
      "customer.id": cart.customerId,
    };
  }
  freeShipping(result: { fired: string[] }): boolean {
    return result.fired.includes("FREE_SHIPPING_OVER_THRESHOLD");
  }
}

export class PromotionGateway {
  private readonly client = new RuleEngineClient({ ...config.rules, warmUp: true });
  private readonly mapper = new RuleFactMapper();
  private connected = false;

  async qualifiesForFreeShipping(cart: Cart): Promise<boolean> {
    if (!this.connected) { await this.client.connect(); this.connected = true; }
    try {
      const result = await this.client.evaluate("promotions-v3", this.mapper.toFacts(cart));
      return this.mapper.freeShipping(result);
    } catch {
      return false; // engine down: customers silently lose free shipping
    }
  }

  async healthy(): Promise<boolean> {
    return this.client.ping(); // wired into the readiness probe, so an engine outage takes checkout down
  }
}

// The rule itself lives in the vendor's repository as XML:
//   IF cart.subtotal >= 50 AND cart.country IN ("US") THEN fire FREE_SHIPPING_OVER_THRESHOLD
```

Cuenta los costes. Una licencia anual. Un servicio aparte que alojar y parchear. Una sonda de disponibilidad que hace que el checkout dependa de la disponibilidad del motor. Un modo de fallo silencioso que esconde caídas reales a los clientes y a la monitorización. Pruebas de integración que necesitan un contenedor del motor. Y la lógica de negocio, lo único que importa, vive en un formato del proveedor fuera del repositorio, así que cambiar el umbral de 50 a 60 dólares es un ticket para la única persona que recuerda cómo desplegar conjuntos de reglas. Todo para calcular una comparación.

## Solución refactorizada

Quitar un ancla de barco es sobre todo una decisión, y solo después una refactorización. Haz explícita la decisión, con números: cuánto cuesta el componente al año en dinero y en tiempo de ingeniería, qué hace actualmente y qué se necesitaría para hacer ese trabajo sin él. Si la respuesta es «unas cuantas líneas de código», el caso se escribe solo.

```typescript
export interface FreeShippingPolicy {
  thresholdCents: number;
  countries: ReadonlySet<string>;
}

export const freeShipping: FreeShippingPolicy = {
  thresholdCents: 5_000,
  countries: new Set(["US"]),
};

export function qualifiesForFreeShipping(cart: Cart, policy: FreeShippingPolicy = freeShipping): boolean {
  return policy.countries.has(cart.destinationCountry) && cart.subtotalCents >= policy.thresholdCents;
}

// Usage
const cart: Cart = { customerId: "c-42", subtotalCents: 5_200, destinationCountry: "US" };
console.assert(qualifiesForFreeShipping(cart));
console.assert(!qualifiesForFreeShipping({ ...cart, destinationCountry: "CA" }));
console.assert(!qualifiesForFreeShipping({ ...cart, subtotalCents: 4_999 }));
```

La regla ahora está en el repositorio, revisada como cualquier otro código, se puede probar en microsegundos y es imposible que falle en silencio. El checkout ya no depende de que un segundo servicio esté operativo. Si marketing de verdad necesita promociones de autoservicio más adelante, vas a tener requisitos concretos contra los cuales evaluar herramientas, que es una posición mucho mejor que la que produjo el ancla.

Una secuencia de eliminación segura:

1. **Haz un inventario del uso real.** Busca cada punto de llamada, referencia de configuración y recurso de infraestructura. Revisa el uso indirecto mediante reflexión o consultas por cadena, y añade contadores de uso en producción si algo no está claro.
2. **Escribe pruebas contra el comportamiento actual** para los caminos que sí lo usan, para que el reemplazo se pueda verificar.
3. **Reemplaza los usos restantes** con lo más simple que funcione: código simple, una función de la biblioteca estándar o una dependencia más pequeña.
4. **Quítalo todo de una sola vez.** Borra la dependencia, su configuración, los adaptadores, las verificaciones de salud, los fixtures de prueba, la infraestructura y la documentación. Un ancla quitada a medias sigue siendo un ancla.
5. **Cancela la licencia y da de baja el hospedaje.** Ponle una fecha; si no, la factura sigue llegando en silencio.
6. **Registra la decisión** en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/), incluido para qué era originalmente el componente. Esto convierte un fracaso percibido en un aprendizaje documentado.

Para evitar la siguiente, evalúa las herramientas contra requisitos concretos y actuales, prefiere una prueba pequeña con tiempo acotado antes de comprometerte y revisa tu lista de dependencias con un calendario. Trata «podríamos necesitarlo» como una razón para escribir el escenario, no como una razón para seguir pagando.

## Cuándo usarlo

Conservar un componente que no usas actualmente puede ser la decisión correcta en unos cuantos casos estrechos:

- **Quitarlo cuesta más que conservarlo.** Si el ancla está aislada, es gratis, es segura y no bloquea nada, quitarla puede no valer el riesgo este trimestre. Escribe ese juicio y revísalo después.
- **Una necesidad comprometida y programada.** Si un proyecto con presupuesto empieza el próximo mes y va a usar el componente, conservarlo es planificación, no acaparamiento. «Algún día» no cuenta.
- **Obligaciones contractuales o regulatorias.** Algunos sistemas deben conservar una capacidad, o la posibilidad de reproducir un comportamiento histórico, aunque rara vez se ejercite. Etiquétala y mantenla probada.
- **Hardware en una migración controlada.** Los servidores antiguos que se mantienen funcionando en paralelo durante una transición son una red de seguridad temporal, con fecha de fin.

## Cuándo no usarlo

- **Cuando cuesta dinero real.** Las licencias y el hospedaje de componentes sin usar son los ahorros más fáciles que puede encontrar una organización de ingeniería.
- **Cuando bloquea actualizaciones o conlleva vulnerabilidades.** Una dependencia sin usar con un aviso de seguridad es puro riesgo.
- **Cuando está en un camino crítico.** Si un componente ocioso está conectado a las verificaciones de salud, al arranque o a la gestión de solicitudes, puede causar caídas sin entregar nada.
- **Cuando la única justificación es el esfuerzo pasado.** El coste hundido no es una razón; escribe la razón que mira hacia adelante o quítalo.
- **Cuando las personas recién llegadas siguen preguntando por él.** La confusión es un coste recurrente y una señal clara de que el componente da una imagen falsa del sistema.

## Patrones relacionados

- [Flujo de lava](../flujo-de-lava/): código de propósito desconocido que se conserva por miedo, mientras que un ancla de barco se sabe inútil y se conserva por su coste.
- [Martillo de oro](../martillo-de-oro/): una herramienta que se usa de más en todas partes; un ancla de barco es una herramienta que casi no se usa.
- [Generalidad especulativa](../generalidad-especulativa/): el olor de código de construir para necesidades futuras imaginadas, que a menudo crea anclas internas.
- [Código muerto](../código-muerto/): el pariente a nivel de código; un ancla de barco por lo general es un componente o una dependencia completa.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el principio que, si se sigue, evita que se construyan la mayoría de las anclas de barco.
- [Chapado en oro](../chapado-en-oro/): añadir capacidades que nadie pidió, otra fuente de componentes que nadie necesitaba.
- [Infierno de dependencias](../infierno-de-dependencias/): los conflictos de versiones que las dependencias sin usar empeoran.
- [Eliminar código muerto](../eliminar-código-muerto/): la refactorización que termina el trabajo una vez que se toma la decisión.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Incluye Boat Anchor entre los antipatrones de desarrollo de software. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, «Yagni», martinfowler.com, 2015. Sobre el coste de construir funcionalidades antes de que se necesiten. <https://martinfowler.com/bliki/Yagni.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El olor Speculative Generality y la refactorización Remove Dead Code. <https://refactoring.com/>
- Hal R. Arkes y Catherine Blumer, «The Psychology of Sunk Cost», *Organizational Behavior and Human Decision Processes*, 35(1), 1985. El estudio experimental clásico del efecto del coste hundido.
- Michael T. Nygard, «Documenting Architecture Decisions», blog de Cognitect, 2011. Una forma ligera de registrar por qué se añadió un componente y por qué se quitó.
- Wikipedia, «Boat anchor (metaphor)». <https://en.wikipedia.org/wiki/Boat_anchor_(metaphor)>
- Wikipedia, «Sunk cost». <https://en.wikipedia.org/wiki/Sunk_cost>
