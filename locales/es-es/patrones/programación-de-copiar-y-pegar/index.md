---
title: Programación de copiar y pegar
slug: programación-de-copiar-y-pegar
category: anti-patterns
kind: anti-pattern
summary: El código se reutiliza duplicándolo en lugar de compartirlo, así que cada copia se debe encontrar y corregir por separado y las copias se van separando en silencio.
aliases:
  - Programación de cortar y pegar
  - Programación con el portapapeles
  - Clonación de software
  - Copy-and-Paste Programming
  - Cut-and-Paste Programming
  - Clipboard Coding
  - Software Cloning
tags:
  - duplication
  - maintainability
  - code-quality
  - refactoring
  - reuse
related:
  - código-duplicado
  - no-te-repitas
  - regla-de-tres
  - extraer-función
  - parametrizar-función
  - cirugía-de-escopeta
  - programación-de-culto-al-cargo
  - subir-método
---
# Programación de copiar y pegar

## Resumen

La programación de copiar y pegar es la reutilización por duplicación: un desarrollador necesita un comportamiento que ya existe en algún lugar, copia el bloque y edita la copia para que encaje. Es la forma más rápida de entregar la segunda funcionalidad y la más lenta de mantener la décima. Cada copia se convierte en una bifurcación independiente del mismo conocimiento, así que un bug corregido en un lugar sobrevive en los demás, y las ediciones pequeñas hacen que las copias se separen hasta que nadie puede decir qué diferencias son intencionales.

## También conocido como

Brown, Malveau, McCormick y Mowbray la describen como Cut-and-Paste Programming (programación de cortar y pegar) en *AntiPatterns* (1998). Los investigadores llaman a los resultados [clones de código](https://en.wikipedia.org/wiki/Duplicate_code) o «clones de software», y a la práctica «clonación». «Programar con el portapapeles» es un nombre informal común.

## Síntomas

- **El mismo bug, notificado varias veces.** Un error de redondeo se corrige en el checkout, después se vuelve a notificar desde la app móvil, después otra vez desde las facturas. Cada informe cae en código distinto.
- **Bloques casi idénticos con diferencias diminutas.** Dos funciones coinciden línea por línea excepto por una constante, un nombre de campo o una condición extra. Nadie recuerda si la diferencia es deliberada.
- **Correcciones que necesitan una búsqueda.** Un cambio empieza buscando con grep una cadena o un comentario para encontrar cada lugar donde vive. Este es el olor de [Cirugía de escopeta](../cirugía-de-escopeta/), causado por la duplicación.
- **Comentarios y errores tipográficos copiados.** La misma variable mal escrita o el mismo TODO obsoleto aparece en varios archivos, una huella digital del portapapeles.
- **Recuentos de líneas que suben con una funcionalidad estancada.** La base de código crece más rápido que la lista de funcionalidades.
- **Los detectores de clones se encienden.** Herramientas como el Copy/Paste Detector (CPD) de PMD o jscpd informan de grandes regiones duplicadas, a menudo entre módulos de equipos distintos.
- **Comportamiento divergente entre canales.** La tienda web y la app móvil calculan comisiones de envío distintas para el mismo carrito, porque cada una tiene su propia copia de la regla.

## Causas

- **De verdad es rápido.** Copiar código que funciona lleva segundos y conlleva poco riesgo inmediato. El coste llega después, y por lo general le cae a alguien más.
- **Miedo a tocar el código compartido.** Si el original no tiene pruebas, lo usan otros equipos o es de alguien más, copiarlo evita una revisión, una reunión de coordinación y el riesgo de romper otra funcionalidad.
- **Productividad medida en producción.** Las métricas que premian las líneas escritas o los tickets cerrados hacen que la duplicación parezca productiva.
- **Abstracciones faltantes.** Cuando el equipo no ha nombrado el concepto (una «política de envío», una «política de reintentos»), no hay un lugar obvio para poner el código compartido, así que a cada funcionalidad le crece el suyo.
- **Fronteras organizacionales.** Dos equipos en repositorios separados no pueden compartir fácilmente una función, así que cada uno escribe la suya. Con el tiempo, la ley de Conway aparece como clones.
- **Ejemplos y plantillas.** Los proyectos iniciales, los fragmentos de la documentación y el código generado están diseñados para copiarse. El problema empieza cuando las copias después se editan y se mantienen a mano.

## Consecuencias

- **Las correcciones de bugs son parciales.** La corrección llega a las copias que el desarrollador conocía. La investigación sobre clones, como el estudio de Juergens y sus colegas «Do Code Clones Matter?», encontró que los cambios inconsistentes en los clones son una fuente real de defectos.
- **El conocimiento se desvía.** Cada copia codifica la misma regla de negocio, así que la regla ahora tiene varias versiones. El principio [No te repitas](../no-te-repitas/) existe precisamente para darle a cada pieza de conocimiento un solo hogar con autoridad.
- **El coste del cambio se multiplica.** Una regla de impuestos nueva, un campo nuevo o un código de error nuevo se debe aplicar N veces, probar N veces y revisar N veces.
- **El coste de lectura se multiplica.** Los lectores deben comparar a ojo bloques parecidos para encontrar qué es realmente distinto.
- **Exposición de seguridad.** Un fragmento vulnerable (concatenación insegura de SQL, verificaciones débiles de la entrada) se extiende a cada lugar donde se pegó, y un parche en una copia deja expuestas las demás.
- **El exceso esconde el diseño.** Cuando los mismos pasos aparecen en todas partes, la estructura real del sistema queda enterrada bajo la repetición.

## Ejemplo

Una tienda en línea tiene tres lugares que calculan el envío de un pedido: el checkout web, la API pública que usa la app móvil y el trabajo nocturno de facturas. Los tres empezaron como el mismo bloque pegado.

```typescript
interface CartLine { sku: string; quantity: number; unitPriceCents: number; weightGrams: number }
interface Address { country: string; region: string }

// web/checkout.ts
export function checkoutShippingCents(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0; // free shipping over $50
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// api/quotes.ts (copied, then "fixed" for Alaska and Hawaii)
export function quoteShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= 5_000) return 0;
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const remote = to.country === "US" && (to.region === "AK" || to.region === "HI");
  const base = to.country === "US" ? (remote ? 1_299 : 599) : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.ceil(grams / 1_000) * perKg;
}

// jobs/invoices.ts (copied from an older version, then edited)
export function invoiceShipping(lines: CartLine[], to: Address): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal > 5_000) return 0; // note: > not >=
  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  const base = to.country === "US" ? 599 : 1_499;
  const perKg = to.country === "US" ? 120 : 450;
  return base + Math.floor(grams / 1_000) * perKg; // floor, not ceil
}
```

Ahora hay tres políticas de envío. Un cliente en Hawái ve un precio en la app y otro en el checkout web. Un pedido de exactamente 50,00 dólares tiene envío gratis en el sitio web y se factura con una comisión. El trabajo de facturas redondea el peso hacia abajo. Nadie decidió nada de esto: cada diferencia es un accidente de cuándo se hizo una copia y quién la editó. Cuando marketing sube el umbral de envío gratis a 75 dólares, alguien tiene que saber de los tres archivos, y nada en el código se lo dice.

## Solución refactorizada

Dale al conocimiento un solo hogar y haz que cada llamador lo use. [Extraer función](../extraer-función/) de Fowler saca la lógica compartida; [Parametrizar función](../parametrizar-función/) convierte las diferencias incidentales en entradas explícitas; cuando los duplicados viven en clases hermanas, [Subir método](../subir-método/) los mueve al padre común. Antes de fusionar, decide para cada diferencia si es intencional (consérvala, como dato) o un bug (bórrala).

```typescript
// shipping/policy.ts: the one place shipping rules live.
export interface ShippingRates {
  freeShippingThresholdCents: number;
  zones: Array<{ matches: (to: Address) => boolean; baseCents: number; perKgCents: number }>;
}

export const defaultRates: ShippingRates = {
  freeShippingThresholdCents: 7_500,
  zones: [
    { matches: (a) => a.country === "US" && ["AK", "HI"].includes(a.region), baseCents: 1_299, perKgCents: 120 },
    { matches: (a) => a.country === "US", baseCents: 599, perKgCents: 120 },
    { matches: () => true, baseCents: 1_499, perKgCents: 450 },
  ],
};

export function shippingCents(lines: CartLine[], to: Address, rates: ShippingRates = defaultRates): number {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  if (subtotal >= rates.freeShippingThresholdCents) return 0;

  const zone = rates.zones.find((z) => z.matches(to));
  if (!zone) throw new Error(`No shipping zone for ${to.country}-${to.region}`);

  const grams = lines.reduce((s, l) => s + l.quantity * l.weightGrams, 0);
  return zone.baseCents + Math.ceil(grams / 1_000) * zone.perKgCents;
}

// Callers: web checkout, API quotes, and invoices all delegate.
const cart: CartLine[] = [{ sku: "KETTLE-2L", quantity: 1, unitPriceCents: 4_200, weightGrams: 1_350 }];
console.log(shippingCents(cart, { country: "US", region: "HI" })); // 1_299 + 2 * 120 = 1_539
console.log(shippingCents(cart, { country: "US", region: "OR" })); // 599 + 2 * 120 = 839
```

Ahora un cambio de umbral es una sola edición, la regla de Hawái aplica en cada canal y un solo conjunto de pruebas fija la política. La diferencia de las zonas remotas, que era real, se convirtió en dato; las diferencias de `>` contra `>=` y de redondeo hacia abajo contra hacia arriba, que eran bugs, desaparecieron.

Una secuencia práctica para una base de código real:

1. **Encuentra los clones.** Ejecuta un detector de clones y después confirma leyendo. Agrupa los clones por el conocimiento que codifican, no solo por su parecido textual.
2. **Fija el comportamiento actual** con pruebas para cada copia, incluidos los casos raros, para que notes cuando la consolidación cambie un resultado.
3. **Clasifica cada diferencia** como intencional o accidental, y pregúntale a la persona dueña del dominio cuando no puedas saberlo.
4. **Extrae y migra un llamador a la vez**, dejando la función antigua como un delegado delgado hasta que todos los llamadores se hayan movido.
5. **Añade una protección.** La detección de clones en la integración continua, con un umbral sensato, evita que se acumulen copias nuevas.

Ten cuidado también en la otra dirección. El ensayo de Sandi Metz «The Wrong Abstraction» sostiene que la duplicación es mucho más barata que una abstracción que no encaja: si fusionar te obliga a añadir indicadores y casos especiales para cada llamador, las copias no eran realmente el mismo conocimiento. La [Regla de tres](../regla-de-tres/) es un buen valor predeterminado: tolera una segunda copia, consolida en la tercera.

## Cuándo usarlo

La duplicación deliberada a veces es la mejor elección:

- **Dos copias de código que solo se parecen.** Si la lógica sirve a reglas de negocio distintas que hoy coinciden y van a cambiar por razones distintas, mantenerlas separadas evita acoplar preocupaciones sin relación.
- **A través de fronteras entre servicios o equipos.** Compartir una biblioteca entre servicios que se despliegan de forma independiente crea acoplamiento en las publicaciones. Un poco de código duplicado, como una función de mapeo, a menudo es más barato que una dependencia compartida.
- **Las pruebas.** El código de prueba favorece la legibilidad sobre la reutilización. Algo de repetición en los pasos de preparación mantiene cada prueba entendible por sí sola, aunque un [Constructor de datos de prueba](../constructor-de-datos-de-prueba/) ayuda cuando la preparación se alarga.
- **Antes de la tercera aparición.** Siguiendo la regla de tres, una segunda copia mientras aprendes qué varía de verdad es razonable, siempre y cuando planees revisarla.
- **Prototipos y spikes** que se van a desechar.

## Cuándo no usarlo

- **Cuando las copias codifican una sola regla de negocio.** Los precios, los impuestos, los permisos y la validación deben tener una sola fuente de verdad, o los canales no se van a poner de acuerdo.
- **Cuando el código es sensible en seguridad.** Las verificaciones de autenticación, la sanitización de la entrada y el código criptográfico se deben parchear en todas partes a la vez, lo que la duplicación hace improbable.
- **Cuando ya estás editando las copias al mismo tiempo.** Si cada cambio en una copia va acompañado del mismo cambio en las demás, la duplicación te está costando ahora mismo.
- **Cuando las copias empezaron a separarse.** Las diferencias sin explicar son bugs latentes; consolida mientras alguien todavía recuerde la intención original.
- **Cuando estás copiando código que no entiendes.** Eso es [Programación de culto al cargo](../programación-de-culto-al-cargo/) además de duplicación, y la copia va a cargar con sus misterios.

## Patrones relacionados

- [Código duplicado](../código-duplicado/): el olor de código que produce la programación de copiar y pegar; el olor describe el código, el antipatrón describe el hábito que lo creó.
- [No te repitas](../no-te-repitas/): el principio que se viola, que trata de las fuentes únicas de conocimiento, no de los caracteres idénticos.
- [Regla de tres](../regla-de-tres/): una protección contra la consolidación prematura, que decide cuándo la duplicación se ha ganado una abstracción.
- [Extraer función](../extraer-función/) y [Parametrizar función](../parametrizar-función/): las refactorizaciones principales para fusionar copias.
- [Subir método](../subir-método/): consolida los duplicados que viven en subclases hermanas.
- [Cirugía de escopeta](../cirugía-de-escopeta/): el síntoma, en el momento del cambio, de las copias dispersas.
- [Programación de culto al cargo](../programación-de-culto-al-cargo/): copiar sin entender; a menudo viaja junto con el copiar y pegar.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. Incluye Cut-and-Paste Programming entre los antipatrones de desarrollo.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Duplicated Code es el primer olor del catálogo, con las refactorizaciones que lo atienden. <https://refactoring.com/>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; edición del 20.º aniversario, 2019. El origen del principio DRY.
- Sandi Metz, «The Wrong Abstraction», 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Chanchal K. Roy, James R. Cordy y Rainer Koschke, «Comparison and Evaluation of Code Clone Detection Techniques and Tools: A Qualitative Approach», *Science of Computer Programming* 74(7), 2009.
- Elmar Juergens, Florian Deissenboeck, Benjamin Hummel y Stefan Wagner, «Do Code Clones Matter?», *Proceedings of the 31st International Conference on Software Engineering (ICSE)*, IEEE, 2009.
- Cory J. Kapser y Michael W. Godfrey, «'Cloning Considered Harmful' Considered Harmful: Patterns of Cloning in Software», *Empirical Software Engineering* 13(6), 2008. Sostiene que cierta clonación es una elección de ingeniería razonable.
- Wikipedia, «Copy-and-paste programming». <https://en.wikipedia.org/wiki/Copy-and-paste_programming>
- Wikipedia, «Duplicate code». <https://en.wikipedia.org/wiki/Duplicate_code>
