---
title: Switches repetidos
slug: switches-repetidos
category: code-smells
kind: code-smell
summary: El mismo switch o la misma cadena de if-else sobre el mismo código de tipo aparece en varios lugares, así que añadir un caso significa encontrar y editar cada copia.
aliases:
  - Sentencias switch
  - Repeated Switches
  - Switch Statements
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - reemplazar-condicional-con-polimorfismo
  - cirugía-de-escopeta
  - complejidad-condicional
  - estrategia
  - estado
  - visitante
  - principio-abierto-cerrado
  - tipo-de-datos-algebraico
---
# Switches repetidos

## Resumen

Los switches repetidos son el olor de la misma condicional que aparece una y otra vez: un `switch` sobre `plan.tier` en los precios, otro en los límites de asientos, otro en las verificaciones de funcionalidades, otro en el correo de facturación. Cada uno codifica parte de lo que significa un nivel, así que añadir un nivel nuevo significa encontrar cada switch y añadirle un caso, y olvidar uno produce un bug. Un solo switch está bien. El olor es la repetición. La cura habitual es reemplazar las condicionales repetidas con [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)), o con una sola tabla de comportamiento por caso, para que cada caso se defina en un solo lugar.

En la primera edición de *Refactoring* de Fowler (1999), el olor se llamaba Switch Statements (sentencias switch), y trataba con sospecha a las sentencias switch en general. La segunda edición (2018) lo renombró Repeated Switches y lo acotó: un switch solitario y bien ubicado no es un olor; la misma lógica de switch duplicada a lo largo del código sí lo es.

## Síntomas

- Buscar un código de tipo (`"enterprise"`, `PlanTier.Team`, `case 3:`) devuelve resultados en muchos archivos, cada uno dentro de un `switch` o de una cadena de `if`/`else if`.
- Las cadenas enumeran el mismo conjunto de casos, en el mismo orden o en órdenes distintos, a veces con un `default` que gestiona en silencio casos en los que nadie pensó.
- Añadir una variante requiere una lista de pendientes («añádela al switch de precios, al de límites, a la puerta de funcionalidades, a la etiqueta, a la exportación») y la lista a veces está mal.
- Un informe de bug dice algo como «el plan nuevo funciona en todas partes excepto en X», donde X es el switch que alguien olvidó.
- Una rama `default` lanza «unknown tier» en tiempo de ejecución, que es como descubres un caso olvidado en producción.
- Los casos difieren en varias formas relacionadas a la vez: un precio, un límite, una etiqueta, una política. Ese paquete de diferencias es un tipo al que no se le ha puesto nombre.

## Por qué perjudica

Los switches repetidos son una forma particular, y muy común, de la [Cirugía de escopeta](../cirugía-de-escopeta/). El conocimiento de lo que significa una variante está disperso en cada switch que la menciona.

- **Añadir un caso es caro y arriesgado.** Cada switch es un lugar que editar, y nada en un `switch` simple sobre un `string` te dice que olvidaste uno. El [Principio abierto-cerrado](../principio-abierto-cerrado/) se viola de la forma más práctica: extender el sistema significa modificar muchas funciones existentes.
- **Los valores predeterminados esconden errores.** Una rama `default:` que devuelve un valor razonable convierte un caso olvidado en un comportamiento equivocado en lugar de un error. Un plan «business» nuevo recibe en silencio el límite de asientos del plan gratuito.
- **La lógica se duplica.** Los switches a menudo comparten estructura, y las correcciones aplicadas a uno no se aplican a los otros.
- **El concepto es invisible.** «¿Qué incluye un plan enterprise?» no tiene una sola respuesta en el código. Tienes que leer cada switch y montarla en tu cabeza.
- **Las pruebas están dispersas.** Cada switch necesita sus propias pruebas por caso, y no hay un lugar natural para probar una variante como un todo.

## Causas

- **Códigos de tipo en lugar de tipos.** Un campo de cadena o de enum determina el comportamiento, y cada módulo que necesita ese comportamiento hace switch sobre el campo. Esto suele empezar como [Obsesión por los primitivos](../obsesión-por-los-primitivos/).
- **Descomposición procedimental.** El código organizado alrededor de operaciones (un módulo de precios, un módulo de límites, un módulo de correos) crece de forma natural con un switch por operación.
- **Funcionalidades incrementales.** El primer switch fue la decisión correcta. El segundo se copió del primero. Para el quinto, el patrón se había convertido en la arquitectura.
- **Miedo a las jerarquías de clases.** Los desarrolladores que se quemaron con herencias profundas evitan el polimorfismo por completo, incluso donde encaja bien.
- **Fronteras entre equipos.** Cada equipo añade su propia condicional sobre un código de tipo compartido en lugar de pedirle al equipo dueño que le añada comportamiento al tipo.

## Ejemplo

Un producto de software como servicio vende tres niveles de suscripción. El nivel es una cadena, y cuatro módulos hacen switch sobre ella.

```typescript
type Tier = "free" | "team" | "enterprise";

interface Subscription { tier: Tier; seats: number }

// billing/pricing.ts
export function monthlyPriceCents(sub: Subscription): number {
  switch (sub.tier) {
    case "free": return 0;
    case "team": return 1_200 * sub.seats;
    case "enterprise": return Math.max(50_000, 2_500 * sub.seats);
    default: return 0;
  }
}

// accounts/limits.ts
export function seatLimit(tier: Tier): number {
  if (tier === "team") return 50;
  if (tier === "enterprise") return Number.POSITIVE_INFINITY;
  return 3;
}

// auth/sso.ts
export function canUseSingleSignOn(tier: Tier): boolean {
  return tier === "enterprise";
}

// web/labels.ts
export function tierLabel(tier: Tier): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "enterprise": return "Enterprise";
    default: return "Unknown";
  }
}
```

El negocio añade un nivel «business»: 20 $ por asiento, hasta 250 asientos, con inicio de sesión único. Extender la unión `Tier` no hace que nada deje de compilar, porque cada función tiene un `default`, un fallthrough implícito o una verificación de igualdad que simplemente devuelve `false`. Un cliente business nuevo pagaría 0 $, recibiría 3 asientos, no tendría inicio de sesión único y vería «Unknown» en el encabezado. Cuatro bugs por un solo cambio.

Hay dos buenas curas en TypeScript. La orientada a objetos aplica [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): cada nivel se convierte en un objeto que contesta todas las preguntas sobre sí mismo, y una sola búsqueda lo crea.

```typescript
interface TierPolicy {
  readonly label: string;
  readonly seatLimit: number;
  readonly singleSignOn: boolean;
  monthlyPriceCents(seats: number): number;
}

const TIERS = {
  free: { label: "Free", seatLimit: 3, singleSignOn: false, monthlyPriceCents: () => 0 },
  team: { label: "Team", seatLimit: 50, singleSignOn: false, monthlyPriceCents: (seats) => 1_200 * seats },
  business: { label: "Business", seatLimit: 250, singleSignOn: true, monthlyPriceCents: (seats) => 2_000 * seats },
  enterprise: {
    label: "Enterprise",
    seatLimit: Number.POSITIVE_INFINITY,
    singleSignOn: true,
    monthlyPriceCents: (seats) => Math.max(50_000, 2_500 * seats),
  },
} satisfies Record<string, TierPolicy>;

export type Tier = keyof typeof TIERS;

export class Subscription {
  constructor(readonly tier: Tier, readonly seats: number) {
    if (seats > this.policy.seatLimit) throw new Error(`${this.policy.label} allows at most ${this.policy.seatLimit} seats`);
  }

  private get policy(): TierPolicy {
    return TIERS[this.tier]; // the one place that dispatches on the tier
  }

  get monthlyPriceCents(): number { return this.policy.monthlyPriceCents(this.seats); }
  get label(): string { return this.policy.label; }
  get canUseSingleSignOn(): boolean { return this.policy.singleSignOn; }
}

// Usage
const acme = new Subscription("business", 40);
console.log(acme.label, acme.monthlyPriceCents, acme.canUseSingleSignOn); // Business 80000 true
```

Ahora un nivel se define en un solo lugar, y `satisfies Record<string, TierPolicy>` significa que un nivel nuevo que olvide su límite de asientos o su precio es un error de compilación. Los consumidores le preguntan a la suscripción en lugar de hacer switch. Cuando el comportamiento por nivel se hace más rico (reglas de prorrateo distintas, gestión distinta de los periodos de prueba), los objetos simples se pueden convertir en clases que implementen `TierPolicy`, que es la disposición de manual de la [Estrategia](../estrategia/).

La cura funcional conserva los switches pero los hace seguros. TypeScript verifica la exhaustividad sobre una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) cuando quitas el `default` y asignas el valor restante a `never`:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${String(value)}`);
}

export function tierLabel(tier: "free" | "team" | "business" | "enterprise"): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "business": return "Business";
    case "enterprise": return "Enterprise";
    default: return assertNever(tier); // compile error here if a case is missing
  }
}
```

Esto convierte cada caso olvidado en un error de compilación, lo que elimina la mayor parte del riesgo. No elimina la dispersión: todavía visitas cada switch. Elige entre las dos curas preguntando qué eje cambia con más frecuencia. Esta concesión se conoce como el [problema de la expresión](https://en.wikipedia.org/wiki/Expression_problem). Si añades variantes nuevas con más frecuencia que operaciones nuevas, agrupa el comportamiento por variante (polimorfismo, tablas de políticas). Si añades operaciones nuevas con más frecuencia que variantes nuevas, como con un árbol de sintaxis abstracta en un compilador, mantén juntas las operaciones y usa switches exhaustivos o el patrón [Visitante](../visitante/).

## Refactorizaciones que ayudan

- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la cura principal. Crea un tipo por caso y mueve cada rama al tipo correspondiente.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): un paso preparatorio cuando el código de tipo vive en una clase existente.
- [Reemplazar lógica condicional con estrategia](../reemplazar-lógica-condicional-con-estrategia/): la variante de Joshua Kerievsky, que mueve la lógica variable a objetos estrategia en lugar de a subclases, útil cuando la clase anfitriona ya tiene una superclase o cuando la variante puede cambiar en tiempo de ejecución.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): convierte primero el código de cadena o de enum en un objeto, lo que le da al comportamiento un lugar a donde ir.
- [Introducir caso especial](../introducir-caso-especial/): cuando una de las ramas repetidas es una verificación de un valor especial (como un cliente faltante), dale a ese valor su propio objeto.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): reúne las funciones por caso en un solo lugar si prefieres una tabla de políticas a una jerarquía de clases.

## Cuándo usarlo

Estas son las situaciones en las que tolerar el olor es una elección razonable.

- El switch aparece una sola vez. Un solo switch en una fábrica que mapea un código a un objeto es la forma estándar de entrar a un mundo polimórfico; *Clean Code* de Robert C. Martin hace la misma concesión.
- El conjunto de casos es cerrado y estable, las operaciones cambian a menudo, y los switches son exhaustivos con verificación en tiempo de compilación. Este es el lado funcional del problema de la expresión, y es un diseño deliberado más que un olor.
- El switch está en una frontera, traduciendo códigos externos (códigos de estado HTTP, tipos de mensajes, enums de la base de datos) a tus propios tipos. Se espera que el código de mapeo en una frontera haga switch.
- Hay dos casos y es poco probable que crezcan. Reemplazar un solo `if` sobre un indicador booleano con una jerarquía de clases es sobreingeniería.

## Cuándo no usarlo

Estas son las situaciones en las que deberías corregir el olor en lugar de vivir con él.

- Se hace switch sobre el mismo código de tipo en tres o más lugares, y se añaden casos nuevos varias veces al año.
- Un caso olvidado ya causó un bug en producción, sobre todo uno enmascarado por una rama `default`.
- Los casos difieren en un paquete de formas relacionadas (precio, límites, etiquetas, permisos) que juntas describen un concepto.
- Equipos distintos del dueño del código de tipo están añadiendo sus propios switches sobre él.
- Los switches no tienen verificación de exhaustividad y no es fácil dársela.

## Patrones relacionados

- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la refactorización que resuelve el olor.
- [Cirugía de escopeta](../cirugía-de-escopeta/): el olor más amplio; los switches repetidos están entre sus causas más comunes.
- [Complejidad condicional](../complejidad-condicional/): el olor de Kerievsky sobre una sola condicional que creció y se enredó. Los switches repetidos tratan de la misma condicional duplicada; la complejidad condicional trata de una sola condicional demasiado complicada. Las dos a menudo llevan a la [Estrategia](../estrategia/).
- [Estrategia](../estrategia/) y [Estado](../estado/): los patrones que más a menudo se introducen para reemplazar los switches, según si la variante se elige una vez o cambia a lo largo de la vida de un objeto.
- [Visitante](../visitante/): la forma orientada a objetos de mantener juntas las operaciones cuando las variantes son estables y las operaciones no.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): uniones cerradas con coincidencia exhaustiva, la alternativa funcional que hace seguros los switches repetidos.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): el principio que violan los switches repetidos.

## Referencias y lecturas adicionales

- Martin Fowler, con contribuciones de Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, con Kent Beck, John Brant, William Opdyke y Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999. El olor «Switch Statements».
- Martin Fowler, «Replace Conditional with Polymorphism», catálogo de refactorizaciones. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. <https://www.informit.com/store/refactoring-to-patterns-9780321213358>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. El capítulo 3 habla de las sentencias switch.
- Philip Wadler, «The Expression Problem», correo a la lista de correo Java Genericity, 1998. Ver también Wikipedia, «Expression problem». <https://en.wikipedia.org/wiki/Expression_problem>
- Manual de TypeScript, «Narrowing», que incluye la verificación de exhaustividad con `never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
