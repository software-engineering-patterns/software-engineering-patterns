---
title: Cirugía de escopeta
slug: cirugía-de-escopeta
category: code-smells
kind: code-smell
summary: Un solo cambio lógico obliga a hacer muchas ediciones pequeñas dispersas en muchos módulos, así que una edición olvidada se convierte en un bug.
aliases:
  - Shotgun Surgery
tags:
  - refactoring
  - coupling
  - cohesion
  - maintainability
related:
  - cambio-divergente
  - switches-repetidos
  - código-duplicado
  - principio-de-cierre-común
  - alta-cohesión
  - mover-función
  - combinar-funciones-en-clase
  - integrar-clase
---
# Cirugía de escopeta

## Resumen

La cirugía de escopeta es el olor que notas cuando un cambio pequeño en los requisitos te obliga a hacer muchas ediciones pequeñas en muchos módulos distintos. El conocimiento detrás de una sola decisión quedó rociado por toda la base de código, así que cambiar esa decisión significa cazar cada fragmento. Es la imagen en espejo del [Cambio divergente](../cambio-divergente/): allá, un módulo cambia por muchas razones; aquí, una razón cambia muchos módulos. La cura es juntar el conocimiento disperso en un solo lugar.

## Síntomas

- Un ticket que suena como un cambio de una línea («añade una opción de envío el mismo día», «sube el umbral del envío gratis») produce un pull request que toca ocho archivos en cinco directorios.
- Mantienes una lista mental o escrita para ciertos cambios: «cuando añadas un método de pago, acuérdate de actualizar el enum, el validador, la plantilla del recibo, el gestor de reembolsos y el filtro de administración».
- Aparecen bugs porque se olvidó un lugar. La opción nueva funciona en el checkout pero muestra una etiqueta en blanco en la hoja de embalaje, o el correo todavía dice el umbral antiguo.
- El mismo literal, regla o lista de casos aparece en varios módulos, cada uno con una forma un poco distinta: un número en un lugar, una cadena en otro, un condicional en un tercero.
- Buscar un término de negocio en el código devuelve docenas de resultados repartidos entre las capas, y ninguno es claramente el dueño.
- El análisis del control de versiones muestra un acoplamiento de cambios fuerte: ciertos archivos casi siempre cambian juntos, aunque viven lejos y nada en el código dice que estén relacionados.

## Por qué perjudica

La cirugía de escopeta es un problema de [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) disfrazado. Los módulos involucrados pueden no tener ninguna dependencia entre sí en tiempo de compilación, y aun así están acoplados mediante conocimiento compartido: cada uno codifica parte de la misma decisión. Ese acoplamiento escondido es peor que una dependencia explícita, porque ninguna herramienta te va a avisar de él.

- **Las ediciones olvidadas se convierten en bugs.** Cuando un cambio requiere ediciones en N lugares y nada impone la consistencia, la probabilidad de que alguien olvide uno crece con N y con la edad del código. El bug resultante suele ser una inconsistencia: el carrito y la factura no coinciden.
- **Los cambios son lentos y dan miedo.** Cada cambio empieza con una fase de arqueología: encontrar cada fragmento. Los desarrolladores con experiencia cargan este conocimiento en la cabeza, lo que los convierte en un cuello de botella y hace lenta la incorporación de gente nueva.
- **Las revisiones no pueden detectar las omisiones.** Un revisor ve los ocho archivos que tocaste, no el noveno que olvidaste.
- **Las reglas se separan.** Las copias de una regla evolucionan de forma independiente. Después de un tiempo nadie sabe qué versión es la correcta, y corregir una copia la separa en silencio del resto.
- **La propiedad se desdibuja.** Ningún módulo es responsable del concepto, así que ninguna suite de pruebas lo cubre por completo.

El principio de diseño en juego es mantener juntas las cosas que cambian juntas, que Robert C. Martin expresa a nivel de paquete como el [Principio de cierre común](../principio-de-cierre-común/) y que David Parnas expresó en 1972 como el [ocultamiento de información](https://en.wikipedia.org/wiki/Information_hiding): cada módulo debería esconder una decisión de diseño que probablemente vaya a cambiar.

## Causas

- **Copiar y pegar.** La forma más rápida de que la página de envíos sepa del envío gratis es copiar la regla del carrito. Haz esto unas cuantas veces y la regla vive en cuatro lugares. Ver [Código duplicado](../código-duplicado/).
- **Hacer switch sobre el mismo código de tipo en todas partes.** Cada módulo que necesita comportarse distinto según el caso tiene su propio `switch` o su propia cadena de `if`. Añadir un caso significa visitar cada uno. Esta forma específica tiene su propio nombre: [Switches repetidos](../switches-repetidos/).
- **Una arquitectura en capas tomada demasiado al pie de la letra.** Una funcionalidad que abarca la interfaz de usuario, el servicio de aplicación, el dominio y la base de datos puede requerir tocar cada capa. Algo de esto es inherente, pero cuando cada capa vuelve a derivar la misma regla, tienes conocimiento disperso en lugar de capas.
- **Dividir con demasiado entusiasmo.** Partir un concepto cohesivo en muchas clases o servicios diminutos, a menudo para curar el cambio divergente o para seguir una regla empírica sobre el tamaño, puede dejar un solo concepto repartido en demasiados hogares.
- **[Asuntos transversales](https://en.wikipedia.org/wiki/Cross-cutting_concern).** Los logs, la autorización, la auditoría y la caché tocan de forma natural muchos módulos. Si cada módulo los implementa a mano, cualquier cambio a la política se convierte en una cirugía de escopeta.

## Ejemplo

Una tienda en línea ofrece envío «estándar» y «exprés». El negocio pide una tercera opción, «el mismo día», disponible solo en algunas ciudades, con su propia tarifa y su propio color de etiqueta en el almacén. Aquí está dónde vive el conocimiento existente sobre los métodos de envío.

```typescript
// cart/pricing.ts
export function shippingFeeCents(method: string, subtotalCents: number): number {
  if (method === "express") return 1_500;
  return subtotalCents >= 5_000 ? 0 : 499; // standard, free over $50
}

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (method !== "standard" && method !== "express") return "Unknown shipping method";
  if (method === "express" && postalCode.startsWith("99")) return "Express is not available in Alaska";
  return null;
}

// warehouse/labels.ts
export function labelColor(method: string): "red" | "white" {
  return method === "express" ? "red" : "white";
}

// notifications/emails.ts
export function deliveryPromise(method: string): string {
  return method === "express"
    ? "Arrives in 1 to 2 business days."
    : "Arrives in 3 to 5 business days. Orders over $50 ship free.";
}

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = ["standard", "express"];
```

Para añadir el envío el mismo día tienes que editar cinco archivos en cinco áreas, cada uno con una codificación distinta de los mismos hechos: una tarifa, reglas de disponibilidad, un color de etiqueta, una promesa de entrega y la pertenencia a la lista de métodos. Olvida el archivo de etiquetas y los paquetes del mismo día salen con una etiqueta blanca, que el almacén trata como estándar. Fíjate también en que «50 $» vive como `5_000` en un lugar y como texto en inglés en otro, así que un cambio de umbral es su propia pequeña escopeta.

La refactorización reúne todo lo que el sistema sabe sobre un método de envío en un solo módulo, usando [Mover función](../mover-función/) y [Combinar funciones en clase](../combinar-funciones-en-clase/). Cada consumidor ahora le pregunta a ese módulo en lugar de decidir por su cuenta.

```typescript
// shipping/methods.ts: the single owner of shipping knowledge.
export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;

interface ShippingMethodPolicy {
  label: string;
  labelColor: "red" | "white" | "green";
  feeCents(subtotalCents: number): number;
  isAvailable(postalCode: string): boolean;
  deliveryPromise: string;
}

const SAME_DAY_POSTAL_PREFIXES = ["100", "941", "606"];
const formatDollars = (cents: number) => `$${(cents / 100).toFixed(0)}`;

export const SHIPPING_METHODS = {
  standard: {
    label: "Standard",
    labelColor: "white",
    feeCents: (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : 499),
    isAvailable: () => true,
    deliveryPromise: `Arrives in 3 to 5 business days. Orders over ${formatDollars(FREE_SHIPPING_THRESHOLD_CENTS)} ship free.`,
  },
  express: {
    label: "Express",
    labelColor: "red",
    feeCents: () => 1_500,
    isAvailable: (postalCode) => !postalCode.startsWith("99"),
    deliveryPromise: "Arrives in 1 to 2 business days.",
  },
  sameDay: {
    label: "Same-day",
    labelColor: "green",
    feeCents: () => 2_500,
    isAvailable: (postalCode) => SAME_DAY_POSTAL_PREFIXES.some((p) => postalCode.startsWith(p)),
    deliveryPromise: "Arrives today if ordered before 11 a.m.",
  },
} satisfies Record<string, ShippingMethodPolicy>;

export type ShippingMethod = keyof typeof SHIPPING_METHODS;

export function isShippingMethod(value: string): value is ShippingMethod {
  return Object.hasOwn(SHIPPING_METHODS, value);
}

export function shippingPolicy(method: ShippingMethod): ShippingMethodPolicy {
  return SHIPPING_METHODS[method];
}
```

Los consumidores se reducen a delegaciones de una línea, y ninguno menciona ya un método específico.

```typescript
import { isShippingMethod, shippingPolicy, SHIPPING_METHODS, type ShippingMethod } from "../shipping/methods";

// cart/pricing.ts
export const shippingFeeCents = (method: ShippingMethod, subtotalCents: number) =>
  shippingPolicy(method).feeCents(subtotalCents);

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (!isShippingMethod(method)) return "Unknown shipping method";
  const policy = shippingPolicy(method);
  return policy.isAvailable(postalCode) ? null : `${policy.label} is not available for ${postalCode}`;
}

// warehouse/labels.ts
export const labelColor = (method: ShippingMethod) => shippingPolicy(method).labelColor;

// notifications/emails.ts
export const deliveryPromise = (method: ShippingMethod) => shippingPolicy(method).deliveryPromise;

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = Object.keys(SHIPPING_METHODS) as ShippingMethod[];

// Usage at checkout
const method = "sameDay";
const error = validateShipping(method, "10001");
if (error === null) {
  console.log(shippingFeeCents(method, 3_200), labelColor(method), deliveryPromise(method));
}
```

Añadir un cuarto método ahora es una edición en un archivo. La cláusula `satisfies` hace que el compilador rechace una entrada nueva que olvide un color de etiqueta o una promesa de entrega, lo que convierte la antigua lista de pendientes en un error de tipos. El umbral también tiene un solo hogar, así que la tarifa y el texto del correo ya no pueden contradecirse.

## Refactorizaciones que ayudan

- [Mover función](../mover-función/) y [Mover campo](../mover-campo/): mueve cada fragmento disperso al módulo que debería ser dueño del concepto. A menudo creas ese módulo primero, vacío, y después le mueves los fragmentos uno a la vez.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): cuando los fragmentos operan sobre los mismos datos, júntalos alrededor de ellos. Una tabla de búsqueda de objetos de política, como en el ejemplo, es una versión ligera.
- [Integrar función](../integrar-función/) e [Integrar clase](../integrar-clase/): cuando el concepto se dividió en demasiadas piezas diminutas, fusiónalas primero, y después divide por mejores líneas. Fowler recomienda esta ruta de forma explícita, aceptando una clase temporalmente grande como un paso hacia una mejor.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): cuando los fragmentos dispersos son switches sobre el mismo código de tipo.
- [Dividir fase](../dividir-fase/): a veces el movimiento correcto es calcular un hecho una vez, al principio, y pasar el resultado en lugar de que cada etapa posterior lo vuelva a derivar.

## Cuándo usarlo

Estas son las situaciones en las que tolerar el olor es una elección razonable.

- El cambio toca varias capas por razones legítimas. Añadir un campo nuevo a un formulario normalmente significa editar la interfaz de usuario, el contrato de la API, el modelo de dominio y una migración de la base de datos. Cada edición expresa una responsabilidad distinta; eso son capas, no conocimiento disperso. Mantén estas ediciones pequeñas y mecánicas.
- El cambio ocurre rara vez, quizá una vez al año, y los lugares a editar son pocos y fáciles de encontrar con una búsqueda. El coste de una abstracción nueva puede superar la edición extra ocasional.
- Los módulos pertenecen a servicios desplegados por separado que son de equipos distintos. Centralizar una regla en una biblioteca compartida acopla sus ciclos de lanzamiento; un poco de duplicación, protegida por [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) o pruebas compartidas, puede ser mejor trato.
- Un asunto transversal ya lo gestiona un mecanismo del framework, como un middleware o decoradores, y las ediciones por módulo que quedan son activaciones de una línea.

## Cuándo no usarlo

Estas son las situaciones en las que deberías corregir el olor en lugar de vivir con él.

- Una edición olvidada ya causó un bug en producción, o los revisores siguen detectando omisiones.
- Tu equipo mantiene una lista de «cómo añadir un X» de más de dos o tres pasos.
- El conocimiento disperso es una regla de negocio (precios, límites, elegibilidad, cumplimiento) donde la inconsistencia cuesta dinero o crea riesgo legal.
- El mismo conjunto de archivos aparece junto commit tras commit, y la tasa de cambio es alta.
- Las personas nuevas del equipo no pueden hacer el cambio sin la ayuda de la única persona que sabe dónde están todas las piezas.

## Patrones relacionados

- [Cambio divergente](../cambio-divergente/): el olor opuesto. Un módulo con muchas razones para cambiar frente a una razón que toca muchos módulos. Lo ideal es una correspondencia uno a uno entre las razones para cambiar y los módulos.
- [Switches repetidos](../switches-repetidos/): una causa específica y muy común de la cirugía de escopeta, donde los fragmentos dispersos son condicionales sobre el mismo código de tipo.
- [Código duplicado](../código-duplicado/): la lógica copiada es conocimiento disperso; eliminar la duplicación a menudo elimina también la cirugía de escopeta.
- [Principio de cierre común](../principio-de-cierre-común/): agrupa en un componente las clases que cambian por las mismas razones.
- [Alta cohesión](../alta-cohesión/): juntar un concepto en un módulo sube la cohesión y baja el acoplamiento escondido.
- [Mover función](../mover-función/), [Combinar funciones en clase](../combinar-funciones-en-clase/) e [Integrar clase](../integrar-clase/): las principales refactorizaciones que consolidan el conocimiento disperso.

## Referencias y lecturas adicionales

- Martin Fowler, con contribuciones de Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, con Kent Beck, John Brant, William Opdyke y Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999.
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Wikipedia, «Shotgun surgery». <https://en.wikipedia.org/wiki/Shotgun_surgery>
- David L. Parnas, «On the Criteria to Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. Cubre el Common Closure Principle.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015. Describe el análisis del acoplamiento temporal (de cambios), una forma práctica de detectar este olor a partir del historial del control de versiones.
- Mika Mäntylä, Jari Vanhanen y Casper Lassenius, «A Taxonomy and an Initial Empirical Study of Bad Smells in Code», ICSM, IEEE, 2003. <https://doi.org/10.1109/ICSM.2003.1235447>
