---
title: Efecto de plataforma interna
slug: efecto-de-plataforma-interna
category: anti-patterns
kind: anti-pattern
summary: Un sistema llega a ser tan configurable que se convierte en una copia más lenta y más débil de la plataforma sobre la que se construyó.
aliases:
  - Plataforma interna
  - Inner-Platform Effect
  - Inner Platform
tags:
  - over-engineering
  - configurability
  - abstraction
  - maintainability
related:
  - efecto-del-segundo-sistema
  - reinventar-la-rueda
  - motor-de-reglas
  - modelo-entidad-atributo-valor
  - codificación-rígida
  - generalidad-especulativa
  - intérprete
  - configuración-externalizada
---
# Efecto de plataforma interna

## Resumen

El efecto de plataforma interna ocurre cuando un equipo hace una aplicación tan personalizable, tan genérica, tan «cualquiera puede cambiarla sin un despliegue», que a la aplicación le crece su propio sistema de tipos, su propio lenguaje de consultas, su propio flujo de control y, con el tiempo, su propio lenguaje de programación sin depurador. El resultado es una réplica de la plataforma sobre la que se ejecuta (la base de datos, el lenguaje, el sistema operativo), solo que más lenta, menos segura, sin herramientas y entendida solo por las personas que la construyeron. Terminas escribiendo programas otra vez, solo que en un lenguaje peor.

## También conocido como

Plataforma interna. El nombre viene de Alex Papadimoulis, quien lo describió en The Daily WTF en abril de 2006 como el resultado de «designing a system to be so customizable that it ends becoming a poor replica of the platform it was designed with» (diseñar un sistema tan personalizable que termina convirtiéndose en una pobre réplica de la plataforma con la que se diseñó). La idea es más antigua que el nombre: la [décima regla de Greenspun](https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule) bromea con que cualquier programa en C o Fortran lo bastante complicado contiene una implementación ad hoc, especificada de manera informal, llena de bugs y lenta de la mitad de Common Lisp. Las observaciones relacionadas incluyen el «soft coding» y el problema de «la configuración que se convirtió en un lenguaje».

## Síntomas

- **Una tabla llamada `Tables` o `Fields`.** El esquema de la base de datos describe un esquema: columnas `entity`, `attribute`, `value`, o una tabla `custom_fields` a través de la cual lee cada funcionalidad. Este es el [Modelo entidad-atributo-valor](../modelo-entidad-atributo-valor/) usado donde bastarían tablas reales.
- **Configuración con flujo de control.** Archivos JSON o YAML (YAML Ain't Markup Language) que contienen `if`, `and`, `or`, bucles, asignación de variables o referencias a otras entradas de configuración. Una vez que la configuración tiene condicionales, es código sin compilador.
- **Un evaluador de expresiones hecho en casa.** En algún lugar hay una función que recorre un árbol de nodos `{ op: "gt", left: ..., right: ... }`. El trimestre pasado le crecieron funciones de cadenas y este trimestre aritmética de fechas.
- **«Las personas del negocio lo pueden cambiar», y nadie fuera de ingeniería lo hace nunca.** La observación clave de Papadimoulis: la personalización llega a ser tan complicada que solo un programador la puede modificar. El autoservicio prometido nunca llega.
- **Funcionalidades que la plataforma ya tenía, reconstruidas.** Sistemas de permisos hechos a medida encima de los permisos de la base de datos, logs de transacciones hechos a medida encima de las transacciones de la base de datos, verificación de tipos hecha a medida encima de los tipos del lenguaje.
- **Bugs que las herramientas habrían detectado.** Los errores tipográficos en los nombres de campos de las reglas fallan en tiempo de ejecución en producción, porque ningún compilador, linter ni ejecutor de pruebas entiende el lenguaje interno.
- **Depurar con prints en la base de datos.** No puedes poner un punto de interrupción dentro de una regla, así que los desarrolladores añaden filas de logging a una tabla.

## Causas

- **Un deseo real de evitar los despliegues.** Las publicaciones eran lentas y dolorosas, así que el equipo movió la lógica a donde podía cambiar sin una publicación. El problema de fondo (la entrega lenta) sigue sin resolverse mientras el rodeo crece.
- **Variación anticipada que nunca llegó.** Los diseñadores imaginan cada regla futura posible y construyen un motor genérico para expresarlas todas. Esta es la [Generalidad especulativa](../generalidad-especulativa/) a escala arquitectónica.
- **Desconfianza en los desarrolladores o en los procesos de cambio.** «Dejaremos que el negocio lo configure» a veces es una forma de rodear un proceso lento de aprobación del código.
- **El atractivo del metaproblema.** Construir un motor genérico es más interesante que construir la quinta regla de descuento. El [Efecto del segundo sistema](../efecto-del-segundo-sistema/) de Fred Brooks describe un impulso relacionado de incluir todas las ideas a la vez.
- **Desconocer la plataforma.** Un equipo que no sabe que la base de datos admite columnas JSON, restricciones de verificación o vistas va a construir esas cosas otra vez en la aplicación.
- **Deriva incremental.** Empieza como un indicador, pasa a ser una lista de indicadores, después una condición, después una condición con `and`, después condiciones anidadas, después variables. Ningún paso individual parece construir un lenguaje.

## Consecuencias

- **Pierdes las herramientas de la plataforma.** Los compiladores, los verificadores de tipos, la navegación del IDE (entorno de desarrollo integrado), las herramientas de refactorización, los depuradores, los perfiladores, los frameworks de pruebas, los diffs de la revisión de código y el historial de versiones funcionan sobre el código. Ninguno funciona sobre las filas de una tabla `rules`.
- **El rendimiento sufre.** Cada operación pasa por un intérprete que a su vez se ejecuta sobre la plataforma. Una consulta EAV (entidad-atributo-valor) que sería una búsqueda indexada se convierte en una docena de autouniones que el planificador de consultas no puede optimizar.
- **La integridad desaparece.** Las claves foráneas, las restricciones de verificación y los tipos que la base de datos o el compilador impondrían se deben reimplementar a mano, y por lo general no se hace.
- **Solo los expertos lo pueden cambiar.** El lenguaje interno no tiene documentación, ni Stack Overflow, ni mensajes de error que valga la pena leer. El conocimiento se concentra en una o dos personas, lo que alimenta una dinámica de [Desarrollador héroe](../desarrollador-héroe/).
- **El cambio es más arriesgado, no más seguro.** Un cambio de configuración que se salta la revisión de código y las pruebas puede tumbar producción con la misma facilidad que un mal despliegue, con menos visibilidad.
- **La plataforma interna sigue creciendo.** Cada funcionalidad que falta (bucles, funciones, gestión de errores) se añade bajo demanda. Con suficiente tiempo, converge en un lenguaje de propósito general, diseñado por accidente.

## Ejemplo

Una tienda en línea quiere que marketing cree promociones sin ingeniería. El equipo construye un «motor de reglas de promociones» en el que las reglas se guardan como documentos JSON con un pequeño lenguaje de expresiones.

```typescript
type Expr =
  | { op: "literal"; value: number | string | boolean }
  | { op: "field"; path: string }
  | { op: "var"; name: string }
  | { op: "gt" | "lt" | "eq"; left: Expr; right: Expr }
  | { op: "and" | "or"; args: Expr[] }
  | { op: "mul" | "add" | "sub"; left: Expr; right: Expr }
  | { op: "if"; cond: Expr; then: Expr; else: Expr }
  | { op: "let"; name: string; value: Expr; body: Expr }
  | { op: "sum"; listPath: string; itemExpr: Expr };

interface PromotionRow { id: string; name: string; active: boolean; discountExpr: Expr }

type Scope = Record<string, unknown>;

function lookup(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (acc, key) => (acc as Record<string, unknown> | undefined)?.[key],
    obj,
  );
}

// The interpreter grows a new case every sprint.
function evaluate(expr: Expr, ctx: unknown, scope: Scope = {}): unknown {
  switch (expr.op) {
    case "literal": return expr.value;
    case "field": return lookup(ctx, expr.path);
    case "var": return scope[expr.name];
    case "gt": return Number(evaluate(expr.left, ctx, scope)) > Number(evaluate(expr.right, ctx, scope));
    case "lt": return Number(evaluate(expr.left, ctx, scope)) < Number(evaluate(expr.right, ctx, scope));
    case "eq": return evaluate(expr.left, ctx, scope) === evaluate(expr.right, ctx, scope);
    case "and": return expr.args.every((a) => Boolean(evaluate(a, ctx, scope)));
    case "or": return expr.args.some((a) => Boolean(evaluate(a, ctx, scope)));
    case "mul": return Number(evaluate(expr.left, ctx, scope)) * Number(evaluate(expr.right, ctx, scope));
    case "add": return Number(evaluate(expr.left, ctx, scope)) + Number(evaluate(expr.right, ctx, scope));
    case "sub": return Number(evaluate(expr.left, ctx, scope)) - Number(evaluate(expr.right, ctx, scope));
    case "if": return evaluate(expr.cond, ctx, scope) ? evaluate(expr.then, ctx, scope) : evaluate(expr.else, ctx, scope);
    case "let": return evaluate(expr.body, ctx, { ...scope, [expr.name]: evaluate(expr.value, ctx, scope) });
    case "sum": {
      const items = (lookup(ctx, expr.listPath) as unknown[] | undefined) ?? [];
      return items.reduce<number>((total, item) => total + Number(evaluate(expr.itemExpr, item, scope)), 0);
    }
  }
}

// "Gold customers get 10% off carts over $100", as stored in the database.
const goldTenPercent: PromotionRow = {
  id: "promo-17",
  name: "Gold 10%",
  active: true,
  discountExpr: {
    op: "let",
    name: "subtotal",
    value: { op: "sum", listPath: "items", itemExpr: { op: "mul", left: { op: "field", path: "qty" }, right: { op: "field", path: "priceCents" } } },
    body: {
      op: "if",
      cond: { op: "and", args: [
        { op: "eq", left: { op: "field", path: "customer.tier" }, right: { op: "literal", value: "gold" } },
        { op: "gt", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 10_000 } },
      ] },
      then: { op: "mul", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 0.1 } },
      else: { op: "literal", value: 0 },
    },
  },
};

const cart = { customer: { tier: "gold" }, items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(evaluate(goldTenPercent.discountExpr, cart)); // 1200
```

El TypeScript en sí está bien. El problema es en lo que se convirtió: un pequeño Lisp con `let`, `if` y `sum`, guardado como JSON. Nadie en marketing ha escrito nunca una de estas a mano; los ingenieros las escriben, las pegan en una pantalla de administración y esperan lo mejor. Un error tipográfico en `"customer.tier"` produce `undefined` en silencio, así que la regla nunca se dispara y nadie se da cuenta hasta que un cliente se queja. No hay pruebas unitarias para las reglas, ni diff en la revisión de código, ni forma de encontrar cada regla que lee `customer.tier` antes de renombrarlo. La solicitud del próximo trimestre («solo entre semana, y sin acumularse con el envío gratis») significa añadir funciones de fechas y una noción de orden de las reglas al intérprete. El motor ya reimplementa variables, condicionales e iteración, que TypeScript tuvo todo el tiempo.

## Solución refactorizada

Devuelve la lógica al lenguaje anfitrión y haz configurables solo los parámetros. Pregunta qué varía de verdad de una semana a otra. Por lo general es un conjunto pequeño de números y listas (umbrales, porcentajes, niveles elegibles, fechas), mientras que las formas de las reglas cambian rara vez y vale la pena una revisión de código cuando cambian.

```typescript
interface CartItem { sku: string; qty: number; priceCents: number }
interface Cart { customerTier: "standard" | "silver" | "gold"; items: CartItem[] }

const subtotalOf = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.qty * i.priceCents, 0);

// Each promotion kind is ordinary, typed, tested code.
interface Promotion {
  readonly id: string;
  discountCents(cart: Cart, now: Date): number;
}

interface TierThresholdParams {
  id: string;
  tiers: ReadonlyArray<Cart["customerTier"]>;
  minSubtotalCents: number;
  percentOff: number;
  validFrom: Date;
  validUntil: Date;
}

class TierThresholdPromotion implements Promotion {
  constructor(private readonly p: TierThresholdParams) {
    if (p.percentOff <= 0 || p.percentOff > 50) throw new RangeError(`percentOff out of range for ${p.id}`);
  }
  get id(): string { return this.p.id; }
  discountCents(cart: Cart, now: Date): number {
    if (now < this.p.validFrom || now > this.p.validUntil) return 0;
    if (!this.p.tiers.includes(cart.customerTier)) return 0;
    const subtotal = subtotalOf(cart);
    return subtotal > this.p.minSubtotalCents ? Math.round((subtotal * this.p.percentOff) / 100) : 0;
  }
}

// Marketing edits parameters through a validated form; engineers add new kinds in code.
type PromotionConfig = { kind: "tier-threshold" } & Omit<TierThresholdParams, "validFrom" | "validUntil"> & {
  validFrom: string;
  validUntil: string;
};

function buildPromotion(cfg: PromotionConfig): Promotion {
  switch (cfg.kind) {
    case "tier-threshold":
      return new TierThresholdPromotion({ ...cfg, validFrom: new Date(cfg.validFrom), validUntil: new Date(cfg.validUntil) });
  }
}

const promo = buildPromotion({
  kind: "tier-threshold", id: "promo-17", tiers: ["gold"],
  minSubtotalCents: 10_000, percentOff: 10,
  validFrom: "2026-11-01T00:00:00Z", validUntil: "2026-12-31T23:59:59Z",
});
const cart: Cart = { customerTier: "gold", items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(promo.discountCents(cart, new Date("2026-12-01T12:00:00Z"))); // 1200
```

Los tipos de promoción son una familia de [Estrategia](../estrategia/): cada uno es una clase que el compilador verifica, que el IDE puede navegar y que una prueba unitaria puede cubrir. La superficie configurable es un registro tipado con validación en la frontera, que marketing de verdad puede editar, porque pide «niveles», «mínimo» y «porcentaje» en lugar de un árbol de expresiones. Cuando marketing pide un tipo nuevo de promoción, un ingeniero añade una clase en una tarde y se entrega por el pipeline normal. Si los despliegues son demasiado lentos para que eso parezca aceptable, arregla el [Pipeline de despliegue](../pipeline-de-despliegue/) en lugar de rodearlo.

Cómo llegar ahí desde una plataforma interna existente:

1. **Haz un inventario de lo que de verdad hacen las reglas.** Consulta la tabla de reglas y agrupa por forma. Por lo general vas a encontrar un puñado de patrones distintos con parámetros distintos.
2. **Escribe cada patrón como una clase o una función**, con pruebas de caracterización que pasen cada regla existente tanto por el intérprete como por el código nuevo y comparen los resultados.
3. **Migra las filas a registros de parámetros**, una forma a la vez, y borra funcionalidades del intérprete a medida que desaparece su último usuario.
4. **Conserva una salida de emergencia solo si se usa.** Si una o dos reglas de verdad son únicas, escríbelas también como código.
5. **Mueve la configuración real que queda** (interruptores de funcionalidades, umbrales) a la [Configuración externalizada](../configuración-externalizada/) o a un sistema de [Interruptor de funcionalidades](../interruptor-de-funcionalidades/), que están diseñados para valores, no para lógica.

## Cuándo usarlo

Hay casos en los que construir una plataforma dentro de tu plataforma es el producto, o en los que el coste se justifica:

- **Estás construyendo una plataforma.** Las fórmulas de hojas de cálculo, los constructores de flujos de trabajo, las herramientas low-code y los sistemas de mods para videojuegos son plataformas internas a propósito; sus usuarios son los clientes, y el equipo invierte en un editor, documentación, mensajes de error y una estrategia de pruebas.
- **Hay que aislar código no fiable o de terceros.** Un lenguaje restringido que solo puede tocar lo que expones (como se diseñó la plataforma Java para la portabilidad y el aislamiento) es más seguro que ejecutar código arbitrario del anfitrión.
- **Existe una audiencia real de expertos del dominio y se le ha observado usarlo.** Los actuarios o los especialistas fiscales que mantienen cientos de reglas pueden justificar un [Motor de reglas](../motor-de-reglas/) o un [lenguaje específico de dominio](https://en.wikipedia.org/wiki/Domain-specific_language), sobre todo uno maduro y listo para usarse, con herramientas.
- **Portabilidad entre anfitriones muy distintos.** Una capa de abstracción sobre servicios de bajo nivel incómodos o no portables puede valer una plataforma interna delgada, siempre que se mantenga delgada.

## Cuándo no usarlo

- **Cuando los ingenieros son las únicas personas que editan la «configuración».** Entonces es código en un lenguaje peor. Escríbelo en el real.
- **Cuando la motivación es evitar los despliegues lentos.** Arregla el proceso de publicación; un pipeline más rápido ayuda a cada cambio, mientras que un motor de reglas solo ayuda a los cambios que puede expresar.
- **Cuando la base de datos ya ofrece la funcionalidad.** Usa tablas, columnas, restricciones y columnas JSON reales antes de inventar un esquema EAV.
- **Cuando la variación es un puñado de parámetros.** Un registro de configuración tipado basta. El fallo opuesto, la [Codificación rígida](../codificación-rígida/) de cada umbral, también es mala, pero la cura son los parámetros, no un lenguaje.
- **Cuando no te puedes permitir herramientas para el lenguaje interno.** Sin un editor, validación, pruebas y versionado, la plataforma interna va a costar más que el código que reemplazó.

## Patrones relacionados

- [Efecto del segundo sistema](../efecto-del-segundo-sistema/): el impulso de construir la versión general que lo incluye todo; las plataformas internas a menudo llegan como parte de un segundo sistema.
- [Reinventar la rueda](../reinventar-la-rueda/): reconstruir una biblioteca o una herramienta existente. El efecto de plataforma interna es el caso especial en el que la rueda que reinventas es la plataforma sobre la que estás parado.
- [Motor de reglas](../motor-de-reglas/): la versión legítima y deliberada de un lenguaje interno de reglas. La diferencia es la intención, la audiencia y la inversión en herramientas.
- [Modelo entidad-atributo-valor](../modelo-entidad-atributo-valor/): la plataforma interna con sabor a base de datos, con un esquema guardado como datos.
- [Codificación rígida](../codificación-rígida/): el extremo opuesto; el punto medio sano es código para la lógica y configuración para los valores.
- [Generalidad especulativa](../generalidad-especulativa/): el olor de código de construir una flexibilidad que nadie pidió, que las plataformas internas encarnan a escala de sistema.
- [Intérprete](../intérprete/): el patrón de diseño que la plataforma interna por lo general reinventa, a menudo sin saberlo.
- [Configuración externalizada](../configuración-externalizada/): a donde pertenecen los valores que de verdad varían según el entorno o con el tiempo.

## Referencias y lecturas adicionales

- Alex Papadimoulis, «The Inner-Platform Effect», The Daily WTF, 21 de abril de 2006. El artículo que le puso nombre al antipatrón. <https://thedailywtf.com/articles/The_Inner-Platform_Effect>
- Wikipedia, «Inner-platform effect». <https://en.wikipedia.org/wiki/Inner-platform_effect>
- Wikipedia, «Entity–attribute–value model». <https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Wikipedia, «Greenspun's tenth rule». <https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995. El ensayo «The Second-System Effect» sobre la atracción hacia los diseños demasiado generales.
- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998.
- Martin Fowler, *Domain-Specific Languages*, Addison-Wesley, 2010. Cuándo vale la pena construir un lenguaje embebido o externo, y cómo mantenerlo pequeño.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Cubre Speculative Generality y las refactorizaciones que quitan la flexibilidad sin uso. <https://refactoring.com/>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010. Su capítulo sobre Entity-Attribute-Value describe la forma de este problema en las bases de datos.
