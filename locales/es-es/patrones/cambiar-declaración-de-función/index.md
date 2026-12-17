---
title: Cambiar declaración de función
slug: cambiar-declaración-de-función
category: refactorings
kind: refactoring
summary: Cambia el nombre, los parámetros o el orden de los parámetros de una función, y actualiza cada llamador, para que la declaración diga lo que hace la función y pida lo que necesita.
aliases:
  - Renombrar función
  - Renombrar método
  - Añadir parámetro
  - Quitar parámetro
  - Cambiar firma
  - Change Function Declaration
  - Rename Function
  - Rename Method
  - Add Parameter
  - Remove Parameter
  - Change Signature
tags:
  - refactoring
  - functions
  - naming
  - apis
related:
  - renombrar-variable
  - renombrar-campo
  - introducir-objeto-parámetro
  - preservar-el-objeto-completo
  - reemplazar-parámetro-con-consulta
  - eliminar-argumento-bandera
  - integrar-función
  - expandir-y-contraer
---
# Cambiar declaración de función

## Resumen

Cambiar declaración de función cambia cómo se presenta una función ante sus llamadores: su nombre, los parámetros que recibe o su orden. Cada llamada se actualiza para coincidir, así que el comportamiento del programa sigue igual mientras su vocabulario mejora. En la primera edición de *Refactoring* de Martin Fowler esto eran varias entradas separadas (Rename Method, Add Parameter, Remove Parameter), y muchas herramientas la llaman Change Signature (cambiar firma). La segunda edición las fusionó porque la mecánica es la misma, y añadió una ruta de migración para las funciones con llamadores que no puedes cambiar todos a la vez.

## Motivación

Las declaraciones de funciones son las articulaciones de un sistema. Quien lee decide si abre una función por su nombre, y un llamador decide qué pasarle por su lista de parámetros. Cuando cualquiera de los dos está mal, el coste se extiende a cada llamador: la gente malinterpreta lo que hace la función, pasa valores que no necesita o le da la vuelta.

**Nombres.** El mejor momento para nombrar una función es después de entenderla, lo que a menudo ocurre mucho después de haberla escrito. Una función llamada `calc` o `process` obliga a cada persona que lee a abrirla. Una función llamada `lateFeeCents` no. El consejo de Fowler es escribir un comentario que describa el propósito de la función y después convertir el comentario en el nombre. Si te descubres explicando una función en un pull request, la explicación probablemente es el nombre que debería tener.

**Parámetros.** La lista de parámetros determina qué contexto necesita una función y, por lo tanto, dónde se puede usar:

- **Quitar un parámetro** que la función ya no usa corta una dependencia y evita que los llamadores construyan un valor para nada.
- **Añadir un parámetro** deja que una función use un valor que antes alcanzaba a través de una global o de una constante codificada de forma rígida, lo que la hace probable y reutilizable.
- **Acotar un parámetro** de un objeto completo al único campo que de verdad lee (por ejemplo, de `Account` a `daysOverdue`) desacopla la función de la forma de ese objeto, así que se puede llamar desde código que tiene un número pero no una cuenta. El movimiento opuesto, pasar el objeto completo en lugar de varios campos, es [Preservar el objeto completo](../preservar-el-objeto-completo/), y elegir entre los dos es una decisión de diseño real más que una regla.
- **Reordenar los parámetros** puede hacer consistentes funciones relacionadas, aunque en TypeScript reordenar dos parámetros del mismo tipo es una trampa que el compilador no va a detectar.

No hay una respuesta correcta permanente para los parámetros. Fowler insiste en que deberías esperar cambiar de opinión conforme entiendes el dominio, y en que sentirte cómodo con esta refactorización es lo que te permite hacerlo.

Cambiar declaración de función es el centro de una familia. Varias refactorizaciones más específicas son casos especiales o parientes cercanas: [Introducir objeto parámetro](../introducir-objeto-parámetro/) reemplaza un grupo de parámetros que viajan juntos, [Eliminar argumento bandera](../eliminar-argumento-bandera/) divide una función controlada por un booleano, [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/) quita un parámetro que la función puede calcular por sí misma y [Parametrizar función](../parametrizar-función/) fusiona funciones casi duplicadas añadiendo un parámetro. Cuando una de ellas encaja, úsala; recurre a Cambiar declaración de función simple para los renombramientos y las adiciones o eliminaciones sencillas. Para renombrar una variable o un campo de un registro en lugar de una función, ver [Renombrar variable](../renombrar-variable/) y [Renombrar campo](../renombrar-campo/).

## Mecánica

Fowler describe dos procedimientos. Usa el simple cuando puedas cambiar la declaración y todos los llamadores de una vez. Usa el de migración cuando haya muchos llamadores, cuando los llamadores vivan en otros repositorios o equipos, o cuando el cambio sea lo bastante complicado para que quieras pasos pequeños.

**Mecánica simple**

1. **Si vas a quitar un parámetro, asegúrate de que el cuerpo no lo use.** Revisa también las sobrescrituras y las implementaciones de interfaces: un parámetro sin usar aquí puede usarlo otra implementación.
2. **Cambia la declaración** al nombre o la lista de parámetros nuevos.
3. **Encuentra cada referencia** a la declaración antigua y actualízala. En TypeScript, el verificador de tipos encuentra las llamadas con la aridad o los tipos de argumentos equivocados, y «Rename Symbol» (F2 en Visual Studio Code) renombra cada referencia semántica en todo el proyecto.
4. **Prueba.**

Haz un cambio a la vez: renombra y prueba; añade un parámetro y prueba. Combinarlos es como se cuelan los errores.

**Mecánica de migración**

1. **Refactoriza el cuerpo si hace falta** para que la parte que quieres conservar sea fácil de extraer.
2. **Usa [Extraer función](../extraer-función/) sobre todo el cuerpo** para crear la función nueva con el nombre y los parámetros nuevos. Si el nombre nuevo choca con el antiguo, usa un nombre temporal.
3. **Haz que la función antigua delegue** en la nueva, adaptando los argumentos según haga falta. Si la función nueva necesita un parámetro que la antigua no tenía, la antigua proporciona un valor sensato.
4. **Prueba.**
5. **Marca la función antigua como obsoleta** para que las herramientas señalen los usos que quedan. En TypeScript, una etiqueta JSDoc `@deprecated` hace que los editores tachen las llamadas a ella.
6. **Migra los llamadores uno a la vez**, probando después de cada uno. Cada migración es un commit pequeño e independiente.
7. **Cuando no queden llamadores, usa [Integrar función](../integrar-función/)** o simplemente borra la función antigua. Si usaste un nombre temporal, renombra la función nueva al nombre final.

En una API publicada, los pasos 5 a 7 pueden llevar meses y abarcar varias versiones. Esta es la forma a nivel de función de [Expandir y contraer](../expandir-y-contraer/): añade la forma nueva, mueve a los clientes y después quita la antigua. Combínala con una política explícita de [Deprecación de API](../deprecación-de-api/) y, para las eliminaciones incompatibles, con [Versionado de API](../versionado-de-api/) o un aumento de versión mayor según el [versionado semántico](https://en.wikipedia.org/wiki/Software_versioning).

## Ejemplo

Un módulo de facturación de un producto de suscripciones exporta esta función. Se llama desde la facturación, desde el trabajo de recobro y desde el código que renderiza los correos de recordatorio.

```typescript
export interface Account {
  id: string;
  ownerEmail: string;
  balanceCents: number;
  daysOverdue: number;
  plan: "starter" | "team" | "enterprise";
}

/** Returns the fee. */
export function fee(account: Account, applyCap: boolean): number {
  if (account.daysOverdue <= 0) return 0;
  const raw = Math.round(account.balanceCents * 0.015) + 500;
  return applyCap ? Math.min(raw, 5_000) : raw;
}

// invoicing.ts
const invoiceFee = fee(account, true);

// collections.ts
const collectionsFee = fee(account, true);

// reminder-email.ts, which only knows a balance and a day count from the email job's payload
const previewFee = fee(
  { id: "", ownerEmail: "", plan: "starter", balanceCents: payload.balanceCents, daysOverdue: payload.daysOverdue },
  true,
);
```

Se aprecian tres problemas. El nombre `fee` no dice qué cargo. El parámetro `Account` obliga al código de correos a fabricar una cuenta solo para pasar dos números. Y cada llamador pasa `true` en `applyCap`; nadie usa el camino sin tope, que ahora está muerto.

**Paso 1: quita el indicador sin usar (mecánica simple).** Todos los llamadores están en este repositorio, así que cambia la declaración y cada llamada en un solo commit. Quitar el parámetro significa borrar la rama sin tope. Una búsqueda confirma que ningún llamador pasa `false`, así que esto es seguro.

```typescript
export function fee(account: Account): number {
  if (account.daysOverdue <= 0) return 0;
  const raw = Math.round(account.balanceCents * 0.015) + 500;
  return Math.min(raw, 5_000);
}
```

**Paso 2: renombra y acota los parámetros (mecánica de migración).** Supón que un paquete de analítica separado, de otro equipo, también importa `fee`. No puedes cambiar su código en el mismo commit, así que migra. Extrae el cuerpo a una función nueva con el nombre y los parámetros que quieres, y haz que la antigua delegue.

```typescript
const LATE_FEE_RATE = 0.015;
const LATE_FEE_FLAT_CENTS = 500;
const LATE_FEE_CAP_CENTS = 5_000;

/** Late fee in cents for an overdue balance; zero when nothing is overdue. */
export function lateFeeCents(balanceCents: number, daysOverdue: number): number {
  if (daysOverdue <= 0) return 0;
  const raw = Math.round(balanceCents * LATE_FEE_RATE) + LATE_FEE_FLAT_CENTS;
  return Math.min(raw, LATE_FEE_CAP_CENTS);
}

/** @deprecated Use lateFeeCents(balanceCents, daysOverdue). Will be removed in billing 4.0. */
export function fee(account: Account): number {
  return lateFeeCents(account.balanceCents, account.daysOverdue);
}
```

Ejecuta las pruebas. Nada cambió para ningún llamador, y ahora los editores tachan cada llamada a `fee`.

**Paso 3: migra los llamadores uno a la vez.**

```typescript
// invoicing.ts
const invoiceFee = lateFeeCents(account.balanceCents, account.daysOverdue);

// collections.ts
const collectionsFee = lateFeeCents(account.balanceCents, account.daysOverdue);

// reminder-email.ts: no fake account any more
const previewFee = lateFeeCents(payload.balanceCents, payload.daysOverdue);
```

El código de correos muestra por qué ayudó acotar: tenía dos números y ahora pasa dos números.

**Paso 4: quita la función antigua.** En cuanto el equipo de analítica haya migrado y haya pasado la ventana de deprecación, borra `fee` en la siguiente versión mayor.

```typescript
console.log(lateFeeCents(120_000, 12)); // 2300
console.log(lateFeeCents(900_000, 45)); // 5000, capped
console.log(lateFeeCents(120_000, 0)); // 0
```

**Una advertencia de TypeScript.** La firma nueva recibe dos parámetros `number`, y un llamador que los intercambie, `lateFeeCents(account.daysOverdue, account.balanceCents)`, todavía compila. Si ese riesgo es real en tu código, considera un solo objeto de opciones (`lateFeeCents({ balanceCents, daysOverdue })`), que es [Introducir objeto parámetro](../introducir-objeto-parámetro/), o tipos distintos para céntimos y días, que es [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/). Hacer que la firma sea difícil de usar mal es parte de acertar con la declaración.

## Cuándo usarlo

- **Cuando el nombre de una función no describe lo que hace.** Si los llamadores tienen que leer el cuerpo para saber qué hace `handle`, `process` o `doIt`, renómbrala.
- **Cuando un parámetro ya no se usa.** Quítalo para que los llamadores dejen de calcular valores para nada, y para que la dependencia desaparezca.
- **Cuando una función va a buscar algo que se le debería dar.** Añade un parámetro en lugar de leer una global, un singleton o el reloj, para que la función se pueda probar.
- **Cuando una función recibe un objeto completo pero lee uno o dos campos**, y los llamadores que no tienen el objeto quieren usarla.
- **Cuando funciones relacionadas reciben sus parámetros en órdenes inconsistentes**, y los llamadores los siguen confundiendo.
- **Cuando cambió el vocabulario del dominio.** Si el negocio ahora dice «suscripción» donde el código dice «plan», renombra las funciones para que el código y la conversación usen las mismas palabras. Ver [Lenguaje ubicuo](../lenguaje-ubicuo/).

## Cuándo no usarlo

- **Cuando encaja una refactorización más específica.** Un grupo de parámetros que siempre viajan juntos pide [Introducir objeto parámetro](../introducir-objeto-parámetro/); un booleano que selecciona comportamiento pide [Eliminar argumento bandera](../eliminar-argumento-bandera/).
- **Cuando la función es una API pública y no tienes ruta de migración.** Renombrar una función exportada de una biblioteca rompe a cada consumidor. Usa la mecánica de migración con un periodo de deprecación, o déjala y añade un alias con un mejor nombre.
- **Cuando a los llamadores se llega de forma dinámica.** Las funciones que se invocan por nombre mediante reflexión, despacho por cadenas, archivos de configuración, tablas de rutas o llamadas a procedimientos remotos son invisibles para «buscar referencias». Un renombramiento puede compilar sin problemas y fallar en producción.
- **Cuando acotas un parámetro que probablemente se vuelva a ampliar.** Si una función lee hoy un campo de un objeto y la siguiente funcionalidad obviamente necesita tres más, conserva el objeto.
- **Cuando el cambio mezcla refactorización con cambio de comportamiento.** Quitar un parámetro del que algún llamador todavía depende es un cambio de comportamiento. Resuelve primero el comportamiento, como un commit separado con sus propias pruebas.
- **Cuando el nombre solo es distinto, no mejor.** Los renombramientos cuestan atención de quienes revisan y ensucian el historial. Renombra cuando el nombre nuevo lleve más información, no para ajustarlo a tu gusto personal.

## Refactorización inversa

Cambiar declaración de función es su propia inversa: cualquier renombramiento o cambio de parámetros se puede revertir aplicándola de nuevo con la declaración antigua. Las parientes más específicas tienen inversas con nombre, como [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/) y [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/), y [Parametrizar función](../parametrizar-función/) y [Eliminar argumento bandera](../eliminar-argumento-bandera/).

## Patrones relacionados

- [Renombrar variable](../renombrar-variable/) y [Renombrar campo](../renombrar-campo/): el mismo movimiento de nombrado para variables y campos de registros.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): reemplaza un grupo de parámetros con un objeto.
- [Preservar el objeto completo](../preservar-el-objeto-completo/): pasa un objeto completo en lugar de varios de sus campos, lo opuesto a acotar.
- [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/): quita un parámetro que la función puede calcular por sí misma.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/): divide una función controlada por un parámetro booleano.
- [Integrar función](../integrar-función/): quita el envoltorio que delega al final de una migración.
- [Expandir y contraer](../expandir-y-contraer/): la estrategia general detrás de la mecánica de migración.
- [Deprecación de API](../deprecación-de-api/): el lado de política de retirar una declaración antigua que usan llamadores externos.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 presenta Change Function Declaration con su mecánica simple y la de migración. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Change Function Declaration», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. Las entradas separadas «Rename Method», «Add Parameter» y «Remove Parameter».
- Danilo Sato, «ParallelChange», martinfowler.com, 2014. El enfoque de expandir, migrar y contraer para cambiar una interfaz. <https://martinfowler.com/bliki/ParallelChange.html>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 51, «Design method signatures carefully», sobre el nombrado y sobre evitar listas largas de parámetros del mismo tipo.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. El capítulo 3, «Functions», sobre los argumentos de funciones y los argumentos bandera.
- Documentación de TypeScript, «JSDoc Reference», incluida la etiqueta `@deprecated`. <https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html>
- Tom Preston-Werner, «Semantic Versioning 2.0.0». <https://semver.org/>
- Documentación de Visual Studio Code, «Refactoring», incluido Rename Symbol. <https://code.visualstudio.com/docs/editing/refactoring>
