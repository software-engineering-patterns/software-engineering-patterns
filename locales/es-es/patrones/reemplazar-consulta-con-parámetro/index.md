---
title: Reemplazar consulta con parámetro
slug: reemplazar-consulta-con-parámetro
category: refactorings
kind: refactoring
summary: Cuando una función sale a leer un valor de una variable global, del reloj o de otro objeto del que no debería depender, convierte ese valor en un parámetro y deja que el llamador lo proporcione.
aliases:
  - Replace Query with Parameter
tags:
  - refactoring
  - parameters
  - testability
  - purity
related:
  - reemplazar-parámetro-con-consulta
  - función-pura
  - datos-globales
  - inyección-de-dependencias
  - núcleo-funcional-capa-imperativa
  - cambiar-declaración-de-función
  - extraer-función
  - datos-mutables
---
# Reemplazar consulta con parámetro

## Resumen

Reemplazar consulta con parámetro toma un valor que una función busca por sí misma (en una variable global, un singleton, el reloj del sistema o un objeto que no tiene por qué conocer) y lo convierte en un parámetro. Ahora el llamador proporciona el valor, y la función calcula su resultado solo a partir de sus entradas. Es la inversa de [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/), y es una de las formas más directas de convertir una función con dependencias escondidas en una [Función pura](../función-pura/) fácil de probar y de reutilizar.

## Motivación

Cada referencia que una función hace a algo fuera de sus parámetros es una dependencia. Algunas dependencias están bien: una función del módulo de precios puede razonablemente llamar a otra función de precios. Otras son un problema:

- **Estado global o a nivel de módulo.** Una función que lee `config.taxRate` o `currentUser` solo funciona en un entorno donde esa variable global se preparó correctamente. Eso son [Datos globales](../datos-globales/), y convierte cada prueba en un ejercicio de preparación.
- **El reloj y otras fuentes ambientales.** Una función que llama a `new Date()` o a `Date.now()` devuelve otro resultado mañana. Las pruebas que dependen de ella fallan a medianoche, en los años bisiestos o en otra zona horaria en una máquina de integración continua.
- **Objetos compartidos mutables.** Si la función lee un campo de un objeto que otro código cambia, su resultado depende del orden de los eventos en otro sitio. Ese es el olor [Datos mutables](../datos-mutables/) en acción.
- **Dependencias que apuntan en la dirección equivocada.** Una función del dominio que lee de un objeto de solicitud HTTP o del estado de un componente de la interfaz acopla las reglas de negocio a la infraestructura. El código de más bajo nivel y más estable no debería conocer al código de más alto nivel y más volátil.

Mover el valor a un parámetro corrige todo esto. La función gana [transparencia referencial](https://en.wikipedia.org/wiki/Referential_transparency): mismas entradas, misma salida. Esa propiedad es lo que hace que una función sea barata de probar, segura de guardar en caché y simple de razonar. La segunda edición de Fowler describe el compromiso con claridad: el coste es que los llamadores ahora tienen que saber cómo proporcionar el valor, y el beneficio es que la función ya no tiene que hacerlo. Estás subiendo la responsabilidad por la pila de llamadas, hacia el código que ya trata con el mundo exterior.

Ese último punto es por qué esta refactorización encaja tan naturalmente con [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/). La capa lee el reloj, carga la configuración y reúne las entradas. El núcleo las recibe como parámetros y decide. Cada aplicación de Reemplazar consulta con parámetro mueve una dependencia más del núcleo a la capa.

También es la pariente a nivel de función de la [Inyección de dependencias](../inyección-de-dependencias/). La inyección de dependencias normalmente significa pasar colaboradores (un repositorio, un reloj, un logger) al constructor de un objeto. Reemplazar consulta con parámetro hace lo mismo para un solo valor en la frontera de una sola función. Cuando el valor es un servicio más que un dato, la inyección por el constructor suele ser la mejor forma; cuando es un valor simple, un parámetro es más sencillo.

## Mecánica

1. **Usa [Extraer variable](../extraer-variable/) sobre el código de la consulta** para separar la búsqueda del resto del cuerpo de la función. Quieres una línea como `const now = new Date();` al inicio, y que el resto del cuerpo lea solo `now`.
2. **Aplica [Extraer función](../extraer-función/) al cuerpo sin la búsqueda.** Dale a la función nueva un nombre temporal. Recibe el valor extraído como parámetro, más lo que recibía la original.
3. **Integra la variable** que extrajiste en el paso 1, para que la función original ahora sea solo «busca el valor, y después llama a la función nueva con él».
4. **Usa [Integrar función](../integrar-función/) sobre la función original** en cada llamada. Los llamadores ahora hacen la búsqueda ellos mismos y llaman a la función nueva. Ejecuta las pruebas después de cada llamador.
5. **Renombra la función nueva** con el nombre original con [Cambiar declaración de función](../cambiar-declaración-de-función/).

Estos pasos mantienen el código funcionando en cada etapa. Si controlas a todos los llamadores y la función es pequeña, lo puedes hacer en un solo movimiento: añade el parámetro, actualiza a los llamadores, borra la búsqueda. TypeScript estricto marca cada llamada a la que le falta el argumento nuevo.

Un punto intermedio útil es un parámetro con valor predeterminado: `function isTrialExpired(account: Account, now: Date = new Date())`. Los llamadores existentes siguen funcionando, y las pruebas pasan una fecha explícita. Trátalo como un paso de migración y no como un estado final para el código del dominio, porque un valor predeterminado sigue siendo una consulta escondida en la que los llamadores de producción se apoyan sin verla.

## Ejemplo

Un producto de software como servicio les da a las cuentas nuevas una prueba de 14 días. El módulo de facturación decide si una prueba venció y cuántos días quedan.

```typescript
// billing/trial.ts
import { settings } from "../config/settings";

export interface Account {
  id: string;
  plan: "trial" | "starter" | "business";
  createdAt: Date;
  trialExtensionDays: number;
}

const MS_PER_DAY = 86_400_000;

export function trialDaysRemaining(account: Account): number {
  if (account.plan !== "trial") return 0;
  const length = settings.trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((Date.now() - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}

export function isTrialExpired(account: Account): boolean {
  return account.plan === "trial" && trialDaysRemaining(account) === 0;
}
```

Hay dos entradas escondidas: `Date.now()` y `settings.trialLengthDays`, un objeto mutable a nivel de módulo que se carga de las variables de entorno al arrancar. Las pruebas de esto son así:

```typescript
// A flaky test: depends on the real clock and on global settings.
settings.trialLengthDays = 14;
const account: Account = {
  id: "acct-77",
  plan: "trial",
  createdAt: new Date(Date.now() - 10 * 86_400_000),
  trialExtensionDays: 0,
};
expect(trialDaysRemaining(account)).toBe(4);
```

La prueba muta una variable global (y tiene que acordarse de restablecerla), y construye una fecha relativa a la hora actual, lo que funciona hasta que un cambio de horario de verano mueve la aritmética. Peor aún, el equipo de marketing quiere una página de vista previa que muestre «tu prueba terminaría el...» para una duración de prueba hipotética. Eso es imposible mientras la duración se lea de una variable global.

**Paso 1: extrae las búsquedas como variables.**

```typescript
export function trialDaysRemaining(account: Account): number {
  const now = Date.now();
  const trialLengthDays = settings.trialLengthDays;
  if (account.plan !== "trial") return 0;
  const length = trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((now - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}
```

**Pasos 2 a 5: extrae el cuerpo, mueve las búsquedas a los llamadores y renombra.** Usa un `Date` en lugar de un número a secas para la hora, para que el parámetro se documente solo.

```typescript
// billing/trial.ts: no imports from config, no clock
export interface TrialPolicy {
  trialLengthDays: number;
}

export function trialDaysRemaining(account: Account, policy: TrialPolicy, asOf: Date): number {
  if (account.plan !== "trial") return 0;
  const length = policy.trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((asOf.getTime() - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}

export function isTrialExpired(account: Account, policy: TrialPolicy, asOf: Date): boolean {
  return account.plan === "trial" && trialDaysRemaining(account, policy, asOf) === 0;
}
```

Las búsquedas ahora viven en el código que ya trata con el mundo exterior: el gestor de solicitudes y el trabajo nocturno.

```typescript
// http/accountBanner.ts
import { settings } from "../config/settings";
import { trialDaysRemaining, type Account } from "../billing/trial";

export function bannerFor(account: Account): string | null {
  const days = trialDaysRemaining(account, settings, new Date());
  return days > 0 ? `${days} days left in your trial` : null;
}

// http/trialPreview.ts: the feature that was impossible before
export function previewTrialEnd(account: Account, lengthDays: number): number {
  return trialDaysRemaining(account, { trialLengthDays: lengthDays }, new Date());
}
```

Y la prueba se convierte en una tabla simple de entradas y salidas, sin preparación ni limpieza:

```typescript
const policy: TrialPolicy = { trialLengthDays: 14 };
const account: Account = {
  id: "acct-77",
  plan: "trial",
  createdAt: new Date("2026-03-01T00:00:00Z"),
  trialExtensionDays: 0,
};

expect(trialDaysRemaining(account, policy, new Date("2026-03-11T00:00:00Z"))).toBe(4);
expect(isTrialExpired(account, policy, new Date("2026-03-15T00:00:00Z"))).toBe(true);
```

`settings` resulta ser estructuralmente compatible con `TrialPolicy`, así que los llamadores lo pueden pasar directamente. Eso es [Preservar el objeto completo](../preservar-el-objeto-completo/) y el tipado estructural trabajando juntos: el módulo de facturación declara solo lo que necesita, y ya no importa en absoluto el módulo de configuración.

El coste también es visible. Cada llamador ahora pasa dos argumentos más. Si veinte llamadores escriben todos `settings, new Date()`, considera un pequeño envoltorio en la capa exterior, o una clase que reciba la política y un reloj una sola vez por su constructor. El objetivo era quitar la dependencia escondida de la lógica central, no hacer verbosa cada llamada.

## Cuándo usarlo

- **Cuando una función lee el reloj, una fuente aleatoria u otra entrada ambiental.** Pásale la hora o el valor aleatorio, y la función se hace determinista.
- **Cuando una función lee configuración global o a nivel de módulo.** Convertir el valor en un parámetro quita la preparación y la limpieza de las pruebas y permite variaciones por llamada, como vistas previas y cálculos de «qué pasaría si».
- **Cuando una función depende de un módulo que no debería conocer.** Si la lógica de negocio lee de una solicitud, una sesión o un almacén de la interfaz, pásale el valor y corta la dependencia.
- **Cuando quieres guardar en caché o memoizar el resultado.** La memoización solo es correcta para funciones con transparencia referencial. Hacer explícitas las entradas escondidas es el prerrequisito.
- **Cuando avanzas hacia un núcleo funcional.** Cada búsqueda escondida que sacas es una pieza más de lógica que puedes probar sin mocks.

## Cuándo no usarlo

- **Cuando empujaría una búsqueda tediosa hacia muchos llamadores sin una ganancia real.** Si el valor es estable, se deriva de las propias entradas de la función y no tiene ningún problema de capacidad de prueba, un parámetro solo añade ruido. Ese es el caso de [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/).
- **Cuando los llamadores podrían pasar valores inconsistentes.** Si el valor siempre tiene que coincidir con otra entrada (la temporada de una fecha de entrada, la moneda de un importe), un parámetro invita a las discrepancias. Mejor derívalo.
- **Cuando la dependencia es un colaborador, no un valor.** Pasar un repositorio o un cliente HTTP en cada llamada a función es torpe. Usa la inyección por el constructor; ver [Inyección de dependencias](../inyección-de-dependencias/).
- **Cuando la función ya está en la capa exterior.** Un gestor de solicitudes o un trabajo programado es donde pertenecen las búsquedas. Hacer que reciba `now` como parámetro solo mueve la búsqueda a un llamador que no tiene nada mejor que hacer con ella.
- **Cuando la lista de parámetros ya es larga.** Añadir un sexto argumento cambia un olor por otro. Agrupa primero las entradas relacionadas con [Introducir objeto parámetro](../introducir-objeto-parámetro/), o pasa un objeto de contexto.

## Refactorización inversa

[Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/) es la inversa exacta: quita un parámetro que la función puede determinar por sí misma. Ninguna de las dos direcciones es mejor en general. Reemplazar consulta con parámetro favorece la pureza y el desacoplamiento a costa de llamadores más ocupados; su inversa favorece llamadores simples y una sola derivación a costa de una dependencia en la función llamada. Una buena regla práctica: deriva los valores que son hechos sobre las propias entradas de la función, y acepta como parámetros los valores que vienen del mundo exterior.

## Patrones relacionados

- [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/): la inversa; deja que la función calcule un valor en lugar de pedirlo.
- [Función pura](../función-pura/): la propiedad que esta refactorización restaura, una entrada escondida a la vez.
- [Datos globales](../datos-globales/): el olor de código que esta refactorización quita del cuerpo de la función.
- [Datos mutables](../datos-mutables/): las lecturas escondidas de estado compartido mutable son un objetivo común.
- [Inyección de dependencias](../inyección-de-dependencias/): la misma idea a nivel de objeto, para colaboradores en lugar de valores.
- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): la arquitectura que resulta cuando las búsquedas se mueven a los bordes.
- [Extraer función](../extraer-función/) y [Cambiar declaración de función](../cambiar-declaración-de-función/): los bloques de construcción de la mecánica.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», presenta Replace Query with Parameter como la inversa de Replace Parameter with Query. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Query with Parameter», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceQueryWithParameter.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Técnicas como Parameterize Method y Parameterize Constructor para romper dependencias escondidas y poner el código bajo prueba.
- Gary Bernhardt, «Boundaries», charla en SCNA 2012, y el screencast relacionado «Functional Core, Imperative Shell» en Destroy All Software, sobre empujar los efectos secundarios hacia los bordes.
- Mark Seemann y Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019. Cubre la inyección por método como patrón y explica por qué Ambient Context, como un reloj global, es un antipatrón.
- Wikipedia, «Referential transparency». <https://en.wikipedia.org/wiki/Referential_transparency>
- Wikipedia, «Pure function». <https://en.wikipedia.org/wiki/Pure_function>
