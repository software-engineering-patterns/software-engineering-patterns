---
title: Infierno de dependencias
slug: infierno-de-dependencias
category: anti-patterns
kind: anti-pattern
summary: Las dependencias de terceros de un proyecto exigen versiones unas de otras que no se pueden satisfacer todas a la vez, así que las actualizaciones, las instalaciones y las compilaciones se hacen lentas, frágiles y aterradoras.
aliases:
  - Infierno de las DLL
  - Infierno de los JAR
  - Problema de la dependencia en diamante
  - Conflicto de versiones
  - Dependency Hell
  - DLL Hell
  - JAR Hell
  - Diamond dependency problem
  - Version conflict
tags:
  - dependency-management
  - versioning
  - build
  - supply-chain
  - maintainability
related:
  - versionado-semántico
  - dependencia-circular
  - principio-de-dependencias-acíclicas
  - principio-de-dependencias-estables
  - capa-anticorrupción
  - dependencia-del-proveedor
  - no-inventado-aquí
  - abstracción-con-fugas
---
# Infierno de dependencias

## Resumen

El infierno de dependencias es el estado al que llega un proyecto cuando sus paquetes de terceros, y los paquetes que esos paquetes necesitan, se imponen requisitos que no se pueden cumplir todos. La biblioteca A necesita la versión 1 de un componente compartido, la biblioteca B necesita la versión 2 y solo se puede cargar una; o se cargan ambas y en silencio no se ponen de acuerdo. El resultado visible es un equipo que tiene miedo de actualizar cualquier cosa, compilaciones que funcionan en un portátil y fallan en CI (integración continua), y parches de seguridad que se quedan sin aplicar durante meses porque aplicarlos rompe algo que no tiene relación.

## También conocido como

El nombre viene de la industria en general y está documentado en Wikipedia bajo [dependency hell](https://en.wikipedia.org/wiki/Dependency_hell). Las formas específicas de cada plataforma tienen sus propios nombres: el [infierno de las DLL](https://en.wikipedia.org/wiki/DLL_Hell) en Windows, donde las aplicaciones sobrescribían bibliotecas de enlace dinámico compartidas en el directorio del sistema; el infierno de los JAR en la Java Virtual Machine, donde dos versiones de una clase terminan en el mismo classpath; y el problema de la «dependencia en diamante», donde dos de tus dependencias comparten una tercera en versiones incompatibles. En el mundo de JavaScript también vas a oír «el infierno de npm» o «el infierno de node_modules».

## Síntomas

- **Las actualizaciones son eventos.** Subir la versión de una biblioteca requiere un ticket, una rama que vive semanas y una lista de otras bibliotecas que se tienen que mover al mismo tiempo.
- **El resolvedor no encuentra una solución.** El gestor de paquetes informa de requisitos de pares en conflicto, o el equipo tiene el hábito permanente de pasar opciones como `--force` o `--legacy-peer-deps` para saltarse los errores.
- **Copias duplicadas en el árbol.** Herramientas como `npm ls` muestran tres versiones de la misma biblioteca de fechas o de decimales. Los bundles crecen, y los objetos creados por una copia fallan las verificaciones `instanceof` en otra.
- **«Funciona en mi máquina».** Las compilaciones dependen de las versiones que casualmente se resolvieron al instalar, así que dos desarrolladores con el mismo commit obtienen árboles distintos.
- **Versiones fijadas con comentarios como «no actualizar».** Nadie recuerda por qué, y nadie se atreve a averiguarlo.
- **Vulnerabilidades conocidas que siguen abiertas.** La corrección existe en el proyecto de origen, pero solo viene en una versión mayor que choca con otra dependencia.
- **Árboles largos y profundos para funcionalidades pequeñas.** Un solo paquete de conveniencia arrastra docenas de paquetes transitivos que nunca elegiste y nunca revisaste.

## Causas

- **Dependencias transitivas que no controlas.** Tú eliges tus dependencias directas; ellas eligen las suyas. Los conflictos por lo general surgen dos o tres niveles más abajo, donde nadie de tu equipo está mirando.
- **Cambios incompatibles sin un versionado honesto.** El [Versionado semántico](../versionado-semántico/) solo funciona cuando quienes mantienen los paquetes lo siguen. Una versión de parche que cambia el comportamiento, o una biblioteca que nunca sale de 0.x, hace inútiles los rangos de versiones.
- **Instalación global compartida.** El infierno de las DLL vino de muchas aplicaciones que compartían un solo directorio del sistema. Los site-packages globales de Python o un solo classpath compartido recrean el mismo problema.
- **Una versión por proceso.** Muchos entornos de ejecución solo pueden cargar una copia de un módulo o de un nombre de clase. Cuando dos consumidores necesitan versiones mayores distintas, no hay respuesta correcta.
- **Filtrar los tipos de una dependencia a través de tu API.** Cuando la biblioteca B expone tipos de la biblioteca C en su interfaz pública, cada consumidor de B queda acoplado a la versión de C, lo que es una [Abstracción con fugas](../abstracción-con-fugas/) a nivel de paquetes.
- **Actualizaciones pospuestas.** Saltarse las actualizaciones durante un año convierte muchos pasos pequeños y fáciles en un solo salto grande y arriesgado a través de varias versiones mayores a la vez.
- **Bajo coste para añadir, alto coste para quitar.** Añadir un paquete es un comando. Quitarlo después significa encontrar cada lugar donde se llama, así que las dependencias se acumulan.

## Consecuencias

- **Exposición de seguridad.** Los paquetes transitivos sin parchear son una vía común para las vulnerabilidades, y el infierno de dependencias es la razón principal por la que los equipos se atrasan con los parches.
- **Productividad perdida.** Los ingenieros pasan días leyendo changelogs y la salida del resolvedor en lugar de construir funcionalidades. El ensayo de Russ Cox «Our Software Dependency Problem» sostiene que el coste de una dependencia se paga sobre todo después, exactamente de esta forma.
- **Compilaciones frágiles.** Sin un lockfile, una versión nueva de un paquete del que nunca has oído hablar puede romper de la noche a la mañana los despliegues a producción. La eliminación en 2016 del diminuto paquete left-pad del registro de npm rompió compilaciones en todo el ecosistema de JavaScript en una sola tarde.
- **Bugs sutiles en tiempo de ejecución.** Dos copias de una biblioteca significan dos registros, dos singletons, dos conjuntos de identidades de clase. El código que pasa las verificaciones de tipos todavía puede fallar en tiempo de ejecución.
- **Estancamiento.** El equipo deja de actualizar el entorno de ejecución del lenguaje y el framework porque el árbol de dependencias no puede seguirles el paso, y la brecha crece hasta que una reescritura parece más barata que ponerse al día.

## Ejemplo

Un servicio de checkout usa un SDK de pagos. El SDK depende de la versión 1 de una biblioteca de aritmética decimal y verifica que los importes que se le pasan sean instancias de la clase `Decimal` de esa biblioteca. El equipo de checkout, mientras tanto, actualizó su propio código a la versión 2 de la misma biblioteca decimal por su mejor API de redondeo.

```json
{
  "name": "checkout-service",
  "dependencies": {
    "acme-payments-sdk": "^3.4.0",
    "precise-decimal": "^2.1.0"
  }
}
```

El gestor de paquetes instala `precise-decimal@2` en el nivel superior y anida `precise-decimal@1` dentro del SDK. Ambas se llaman `Decimal`, y en TypeScript sus formas se parecen lo suficiente como para que la llamada compile.

```typescript
import { Decimal } from "precise-decimal"; // resolves to version 2
import { PaymentsClient } from "acme-payments-sdk"; // internally uses version 1

interface CartLine { sku: string; quantity: number; unitPrice: string }

const payments = new PaymentsClient({ apiKey: process.env.PAYMENTS_API_KEY ?? "" });

export async function chargeCart(cartId: string, lines: CartLine[], cardToken: string) {
  const total = lines.reduce(
    (sum, line) => sum.plus(new Decimal(line.unitPrice).times(line.quantity)),
    new Decimal(0),
  );

  // Compiles, then fails at runtime inside the SDK:
  // "amount must be an instance of Decimal" because the SDK checks against its own copy.
  return payments.charge({ amount: total, currency: "USD", source: cardToken, reference: cartId });
}
```

El equipo ahora tiene tres malas opciones. Bajar su propio código a la versión 1 y perder la corrección del redondeo. Forzar una sola versión con un override y esperar que el SDK todavía funcione con la versión 2. O esperar a que el proveedor del SDK actualice. Mientras tanto llega un aviso de seguridad para la versión 1 de la biblioteca decimal, y la siguiente versión mayor del SDK, que lo corrige, también cambia la API de cobro. Cada camino toca a la vez varias partes del sistema sin relación entre sí. Eso es el infierno de dependencias en miniatura.

## Solución refactorizada

No hay una sola corrección, porque el problema es en parte técnico y en parte una cuestión de hábitos. El objetivo es un grafo de dependencias pequeño, explícito, reproducible y aislado de tu código de dominio.

**Aísla los tipos de terceros detrás de tu propia frontera.** La raíz del fallo en tiempo de ejecución es que un tipo de terceros cruzó una frontera que no le pertenecía. Pon una [Capa anticorrupción](../capa-anticorrupción/) entre tu código y el SDK, y pasa a través de ella solo tus propios tipos o valores simples (aquí, unidades menores enteras). Solo el adaptador importa el SDK, así que una actualización del SDK toca un solo archivo.

```typescript
// money.ts: your own type, no third-party dependency.
export type Currency = "USD" | "EUR" | "GBP";
export interface Money { readonly minorUnits: bigint; readonly currency: Currency }

export function sumLines(lines: readonly { quantity: number; unitPriceMinor: bigint }[], currency: Currency): Money {
  const minorUnits = lines.reduce((sum, l) => sum + l.unitPriceMinor * BigInt(l.quantity), 0n);
  return { minorUnits, currency };
}

// payment-gateway.ts: the port your domain depends on.
export interface PaymentGateway {
  charge(amount: Money, cardToken: string, reference: string): Promise<{ chargeId: string }>;
}

// acme-payment-gateway.ts: the only file that imports the SDK.
import { PaymentsClient, Decimal as SdkDecimal } from "acme-payments-sdk";

export class AcmePaymentGateway implements PaymentGateway {
  constructor(private readonly client: PaymentsClient) {}

  async charge(amount: Money, cardToken: string, reference: string) {
    // Build the SDK's own Decimal from a string, so its version never leaks out.
    const major = new SdkDecimal(amount.minorUnits.toString()).dividedBy(100);
    const result = await this.client.charge({ amount: major, currency: amount.currency, source: cardToken, reference });
    return { chargeId: result.id };
  }
}

// Usage in checkout: no decimal library and no SDK types in sight.
export async function chargeCart(gateway: PaymentGateway, cartId: string, lines: { quantity: number; unitPriceMinor: bigint }[], cardToken: string) {
  const total = sumLines(lines, "USD");
  return gateway.charge(total, cardToken, cartId);
}
```

Esto supone que el SDK reexporta su `Decimal`; si no lo hace, pídele al proveedor que acepte cadenas o números, que de todos modos es la mejor API.

**Haz que el grafo sea reproducible.** Guarda el lockfile en el repositorio (`package-lock.json`, `pnpm-lock.yaml`, `poetry.lock`, `go.sum`) e instala con el comando que lo respeta exactamente (`npm ci`). El mismo commit debería producir el mismo árbol en cada máquina.

**Prefiere las dependencias de pares para los tipos compartidos.** Si publicas una biblioteca cuya API expone tipos de otra biblioteca, declara esa biblioteca como dependencia de pares para que la aplicación elija una sola versión para todos, en lugar de que cada biblioteca traiga su propia copia anidada.

**Mantén pequeño el árbol.** Antes de añadir un paquete, pregunta cuánto cuesta ser su dueño: su tamaño, su número de dependencias transitivas, su actividad de mantenimiento y si diez líneas de tu propio código bastarían. Esta es una decisión de criterio, y corta en ambos sentidos (ver [No inventado aquí](../no-inventado-aquí/)).

**Actualiza de forma continua.** Los bots de actualización automática que abren pull requests pequeños cada semana convierten una actualización aterradora por año en cincuenta aburridas. Lo aburrido es el objetivo.

**Usa los overrides como bisturí, no como hábito.** Los gestores de paquetes te permiten forzar una versión transitiva (`overrides` en npm, `resolutions` en Yarn, `pnpm.overrides`). Cada override es una promesa de que probaste la combinación, así que registra por qué existe y cuándo quitarlo.

**Detecta los duplicados en CI.** Haz fallar la compilación cuando el árbol contenga más de una versión mayor de paquetes que sabes que deben ser únicos (frameworks, bibliotecas de decimales o de fechas, contenedores de inyección de dependencias).

El sistema de módulos de Go toma otro ángulo con la selección de versión mínima, que elige la versión más antigua que satisface todos los requisitos y hace reproducibles las compilaciones sin un resolvedor aparte. El monorepo de Google impone una regla de «una sola versión» para el código de terceros. Ambos muestran que buena parte del infierno de dependencias es una decisión de política.

## Cuándo usarlo

Nadie elige el infierno de dependencias, pero algunos de sus ingredientes son aceptables a propósito:

- **Prototipos y spikes desechables.** Incorporar paquetes pesados y que se solapan para probar una idea rápido está bien si el código se va a borrar.
- **Tolerar versiones duplicadas de forma temporal durante una migración.** Ejecutar dos versiones mayores de una biblioteca en paralelo mientras mueves los puntos de llamada uno a la vez es un coste razonable y acotado.
- **Fijar a propósito una versión antigua.** Cuando una actualización tiene una regresión conocida, fijar la versión y documentar la razón es mejor que actualizar a ciegas.
- **Aceptar una dependencia grande para un problema difícil.** La criptografía, las zonas horarias y los analizadores sintácticos valen un árbol profundo; escribir los tuyos es más arriesgado.

## Cuándo no usarlo

- **Cuando los tipos de la dependencia se filtran en tu modelo de dominio.** Cada actualización va a propagarse entonces por la lógica de negocio.
- **Cuando los parches de seguridad no se pueden aplicar en días.** Esa es la señal más clara de que el grafo se ha vuelto inmanejable.
- **Cuando las compilaciones no son reproducibles.** Sin un lockfile guardado en el repositorio, siempre estás a una versión de origen de un despliegue roto.
- **Cuando una biblioteca es de larga vida y se comparte entre muchos servicios.** Los conflictos de versiones se multiplican con cada consumidor, así que invierte en una interfaz estrecha y estable.
- **Cuando añades un paquete por unas cuantas líneas de lógica.** El coste continuo de ser dueño de la dependencia por lo general supera el coste de escribirla.

## Patrones relacionados

- [Versionado semántico](../versionado-semántico/): la convención que hace fiables los rangos de versiones; el infierno de dependencias es lo que pasa cuando se ignora o es imposible.
- [Dependencia circular](../dependencia-circular/): un primo estructural dentro de tu propio código, donde los módulos dependen unos de otros; el infierno de dependencias trata de conflictos de versiones entre paquetes.
- [Principio de dependencias acíclicas](../principio-de-dependencias-acíclicas/) y [Principio de dependencias estables](../principio-de-dependencias-estables/): las reglas de Robert C. Martin para mantener sano un grafo de paquetes.
- [Capa anticorrupción](../capa-anticorrupción/): la frontera que evita que los tipos de terceros se extiendan.
- [Dependencia del proveedor](../dependencia-del-proveedor/): una trampa relacionada donde una dependencia pasa a ser demasiado cara de abandonar en lugar de demasiado cara de actualizar.
- [No inventado aquí](../no-inventado-aquí/): el fallo opuesto, reescribirlo todo para evitar por completo las dependencias.
- [Abstracción con fugas](../abstracción-con-fugas/): las bibliotecas que exponen los tipos de sus propias dependencias causan muchos conflictos en diamante.

## Referencias y lecturas adicionales

- Wikipedia, «Dependency hell». <https://en.wikipedia.org/wiki/Dependency_hell>
- Wikipedia, «DLL Hell». <https://en.wikipedia.org/wiki/DLL_Hell>
- Tom Preston-Werner, «Semantic Versioning 2.0.0». <https://semver.org/>
- Russ Cox, «Our Software Dependency Problem», research!rsc, 2019. <https://research.swtch.com/deps>
- Russ Cox, «Minimal Version Selection (Go & Versioning, Part 4)», research!rsc, 2018. <https://research.swtch.com/vgo-mvs>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020. El capítulo sobre la gestión de dependencias habla de la regla de una sola versión y de por qué la gestión de dependencias es más difícil que el control de versiones.
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Introduce los principios de dependencias acíclicas y de dependencias estables.
- Documentación de npm, «package-lock.json». <https://docs.npmjs.com/cli/v10/configuring-npm/package-lock-json>
- Documentación de Go, «Go Modules Reference». <https://go.dev/ref/mod>
