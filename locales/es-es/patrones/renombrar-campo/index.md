---
title: Renombrar campo
slug: renombrar-campo
category: refactorings
kind: refactoring
summary: Cambia el nombre de un campo de un registro, clase o estructura de datos para que diga lo que significan los datos, actualizando cada lector y escritor, incluidos los que están fuera del código.
aliases:
  - Rename Field
tags:
  - refactoring
  - naming
  - data
  - api-evolution
related:
  - renombrar-variable
  - cambiar-declaración-de-función
  - encapsular-registro
  - nombre-misterioso
  - expandir-y-contraer
  - lector-tolerante
  - lenguaje-ubicuo
  - migraciones-de-base-de-datos-versionadas
---
# Renombrar campo

## Resumen

Renombrar campo cambia el nombre de una propiedad de un registro, clase u otra estructura de datos para que el nombre diga lo que significan los datos. Dentro de un solo código TypeScript, el comando de renombrar de un editor hace la mayor parte del trabajo. La dificultad crece con lo lejos que haya viajado el campo: a payloads JSON, columnas de base de datos, esquemas de mensajes, consultas de analítica y el código de otros equipos. Martin Fowler la cubre en el capítulo «Organizing Data» de la segunda edición de *Refactoring*, donde la mecánica para registros muy usados pasa por [Encapsular registro](../encapsular-registro/) para que el renombrado pueda hacerse por etapas.

## Motivación

Las estructuras de datos moldean cómo piensa la gente sobre un programa. Fowler lo plantea citando la observación de Fred Brooks de que las tablas (los datos) revelan un sistema más que sus diagramas de flujo (el código). Un nombre de campo se lee mucho más de lo que se escribe: en el código, en los logs, en las consolas de base de datos, en la documentación de la API y en las conversaciones. Cuando el nombre está mal, cada una de esas personas lectoras paga.

Los nombres de campos salen mal de formas predecibles:

- **El significado cambió.** Un campo llamado `date` en una factura empezó como la fecha de emisión; después de un cambio de facturación, el código empezó a guardar ahí la fecha de vencimiento. Ahora todos los que leen `invoice.date` tienen que conocer la historia.
- **El nombre siempre fue vago.** `status`, `type`, `value`, `flag` y `data` no dicen nada sobre lo que guardan. Son casos de [Nombre misterioso](../nombre-misterioso/) a nivel de campo.
- **El vocabulario cambió.** El negocio ahora dice «cliente» donde el código dice `client`, o «centro de preparación de pedidos» donde el código dice `warehouse`. El diseño guiado por el dominio llama [Lenguaje ubicuo](../lenguaje-ubicuo/) al vocabulario compartido entre quienes desarrollan y quienes conocen el dominio; los nombres de campos que no coinciden con él causan errores de traducción en cada conversación.
- **Faltan las unidades.** `timeout`, `amount` y `weight` invitan a bugs que `timeoutMs`, `amountCents` y `weightKg` previenen. El [Mars Climate Orbiter](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter) se perdió porque el software de un equipo producía valores de impulso en libras-fuerza por segundo mientras el de otro esperaba newtons por segundo; una unidad en el nombre es una defensa barata.
- **Abreviaturas de otra época.** `cust_nm` y `ord_dt` eran razonables cuando los nombres de columnas estaban limitados a unos cuantos caracteres. Ya no lo son.

Renombrar un campo también es una herramienta de diseño. Si no encuentras un buen nombre, puede que el campo guarde dos cosas, o que al registro le falte un concepto. Intentar renombrar a menudo es como lo descubres.

## Mecánica

La mecánica correcta depende del alcance del campo. Averigua en cuál de estos tres casos estás antes de empezar.

**Caso 1: el campo solo se usa dentro de código que controlas y compilas junto.** Así son la mayoría de los campos de una aplicación.

1. Usa el comando de renombrar símbolo de tu editor (F2 en Visual Studio Code, Shift+F6 en WebStorm). El servicio de lenguaje de TypeScript renombra la declaración de la propiedad y cada acceso tipado, incluidos los objetos literales verificados contra el tipo y los patrones de desestructuración.
2. Busca el acceso basado en cadenas que el sistema de tipos no puede ver: `record["oldName"]`, uniones `keyof` escritas como literales de cadena, fixtures de pruebas en archivos JSON, la configuración de mapeo de un mapeador objeto-relacional (ORM) y los esquemas de validación.
3. Ejecuta el verificador de tipos y las pruebas.

**Caso 2: el registro se usa mucho, o quieres renombrar en pasos pequeños.** Esta es la mecánica de Fowler.

1. Si el registro todavía no está encapsulado, aplica [Encapsular registro](../encapsular-registro/) para que todo el acceso pase por accesores.
2. Renombra el campo privado dentro de la clase y actualiza los accesores para que lo usen. Ejecuta las pruebas.
3. Si el constructor recibe el nombre antiguo como parámetro, usa [Cambiar declaración de función](../cambiar-declaración-de-función/) para renombrarlo.
4. Renombra los accesores. Ejecuta las pruebas.

El encapsulamiento te deja renombrar primero el campo interno y después el nombre público, cada uno como un paso pequeño y seguro, y te deja conservar por un tiempo un accesor antiguo como alias obsoleto.

**Caso 3: el campo cruza una frontera.** Aparece en una API pública, un mensaje en una cola, una columna de base de datos, un formato de archivo o una caché. Aquí, código que no puedes recompilar lee o escribe el nombre antiguo, posiblemente durante meses. Usa [Expandir y contraer](../expandir-y-contraer/), también llamado cambio paralelo:

1. **Expande.** Añade el nombre nuevo junto al antiguo. Los escritores escriben los dos. Los lectores prefieren el nombre nuevo y recurren al antiguo si falta.
2. **Migra.** Mueve cada consumidor y productor al nombre nuevo. En una base de datos, rellena la columna nueva y mantén las dos sincronizadas, normalmente mediante [Migraciones de base de datos versionadas](../migraciones-de-base-de-datos-versionadas/).
3. **Contrae.** Cuando la telemetría muestre que nadie lee ni escribe el nombre antiguo, quítalo.

Los consumidores construidos como un [Lector tolerante](../lector-tolerante/), que ignoran los campos que no conocen, hacen indoloro el paso de expandir.

## Ejemplo

Un servicio de facturación tiene un tipo `Invoice` cuyo campo `date` significa la fecha de vencimiento del pago. Un bug reciente, un correo de recordatorio enviado en la fecha de emisión, vino de alguien que razonablemente supuso que `date` significaba la fecha en que se emitió la factura. El equipo decide renombrarlo a `dueDate`. El tipo se expone a través de un endpoint REST público que usan una app móvil y dos integraciones de socios.

```typescript
// Before
export interface Invoice {
  id: string;
  customerId: string;
  issuedAt: Date;
  date: Date; // due date
  totalCents: number;
}

export function isOverdue(invoice: Invoice, today: Date): boolean {
  return today > invoice.date;
}

export function toApi(invoice: Invoice) {
  return {
    id: invoice.id,
    customer_id: invoice.customerId,
    issued_at: invoice.issuedAt.toISOString(),
    date: invoice.date.toISOString(),
    total_cents: invoice.totalCents,
  };
}
```

**Paso 1: renombra dentro del código.** Usa el comando de renombrar del editor sobre `date` en la interfaz `Invoice`. El servicio de lenguaje de TypeScript actualiza `isOverdue`, `toApi` y cada otra referencia tipada. No toca la clave de cadena `date` en el payload de la API, que es lo que quieres: el formato de transmisión es un contrato aparte. El comentario `// due date` ahora es redundante y se va.

**Paso 2: expande la API.** Envía los dos nombres, y marca el antiguo como obsoleto en el tipo que describe el payload para que los clientes internos vean la advertencia en sus editores.

```typescript
export interface Invoice {
  id: string;
  customerId: string;
  issuedAt: Date;
  dueDate: Date;
  totalCents: number;
}

export interface InvoicePayload {
  id: string;
  customer_id: string;
  issued_at: string;
  due_date: string;
  /** @deprecated Use due_date. Will be removed after 2027-06-30. */
  date: string;
  total_cents: number;
}

export function isOverdue(invoice: Invoice, today: Date): boolean {
  return today > invoice.dueDate;
}

export function toApi(invoice: Invoice): InvoicePayload {
  const dueDate = invoice.dueDate.toISOString();
  return {
    id: invoice.id,
    customer_id: invoice.customerId,
    issued_at: invoice.issuedAt.toISOString(),
    due_date: dueDate,
    date: dueDate,
    total_cents: invoice.totalCents,
  };
}

// Incoming updates from partners may still use the old name.
export function readDueDate(body: { due_date?: string; date?: string }): Date {
  const raw = body.due_date ?? body.date;
  if (raw === undefined) throw new Error("due_date is required");
  return new Date(raw);
}

// Usage
const payload = toApi({
  id: "INV-2026-0412",
  customerId: "cus_118",
  issuedAt: new Date("2026-11-01"),
  dueDate: new Date("2026-12-01"),
  totalCents: 48_000,
});
console.log(payload.due_date === payload.date); // true
```

**Paso 3: migra y observa.** Anuncia el cambio en el registro de cambios y en la documentación de la API. Registra o cuenta las solicitudes cuyos cuerpos usan `date` en lugar de `due_date`, y pídeles a los equipos socios que se muevan. Actualiza la app móvil; como las versiones antiguas de la app se quedan instaladas durante meses, el campo antiguo tiene que seguir en las respuestas hasta que el uso de esas versiones baje de un umbral acordado.

**Paso 4: contrae.** En cuanto la métrica de `date` entrante llegue a cero y la versión más antigua admitida de la app lea `due_date`, quita `date` de `InvoicePayload`, de `toApi` y de `readDueDate`. Entonces el compilador te señala cualquier cosa que todavía hiciera referencia a la propiedad obsoleta.

Si `date` también fuera una columna de base de datos, harías ahí las mismas tres fases: añadir una columna `due_date`, escribir en las dos y rellenar, cambiar las lecturas, y después borrar la columna antigua en una migración posterior. Renombrar una columna en una sola migración mientras hay instancias de la aplicación en ejecución rompe cada instancia que todavía ejecuta el código antiguo durante un despliegue gradual.

El cambio de código del paso 1 llevó segundos. Los pasos 2 a 4 llevaron semanas, y eso es normal. El coste de renombrar crece con la distancia que ha viajado un nombre, lo que es un buen argumento para dedicar unos minutos extra a elegir los nombres de campos de cualquier cosa que publiques.

## Cuándo usarlo

- **Cuando el nombre de un campo ya no coincide con lo que guarda.** El desvío de significado, como cuando `date` pasó a ser la fecha de vencimiento, es el caso más peligroso porque quienes leen confían en el nombre equivocado.
- **Cuando cambió el vocabulario del negocio.** Alinea los nombres de campos con el lenguaje que usan quienes conocen el dominio, para que las conversaciones y el código digan lo mismo.
- **Cuando a un campo le faltan unidades u otros calificativos esenciales.** `amount` a `amountCents`, `timeout` a `timeoutMs`.
- **Cuando no puedes explicar un campo sin su historia.** Si entender `flag2` requiere una anécdota, el nombre está fallando.
- **Antes de publicar un campo.** Renombrar es casi gratis mientras el campo vive solo dentro de un código. Corrige los nombres antes de que lleguen a una API, un esquema o un formato de archivo.
- **Como parte de una reestructuración más grande.** Cuando divides un registro o mueves un campo con Mover campo, renombra los campos que ya no tienen sentido en su hogar nuevo.

## Cuándo no usarlo

- **Cuando el campo está en un contrato público y el nombre nuevo es solo un poco mejor.** Una migración de expandir y contraer entre consumidores externos cuesta coordinación real. Renombrar `qty` a `quantity` en una API pública que usan cientos de integradores rara vez vale la pena. Corrígelo en la siguiente versión mayor, o documenta el significado con claridad.
- **Cuando el nombre lo dicta un estándar o un sistema externo.** Los campos definidos por un protocolo, el formato de archivo de un regulador o una API de terceros deberían conservar sus nombres en la frontera. Mejor mapéalos a buenos nombres internos en un adaptador o en una [Capa anticorrupción](../capa-anticorrupción/).
- **Cuando no puedes encontrar a cada lector.** Los campos usados en consultas de analítica improvisadas, pipelines de almacén de datos, búsquedas de logs u hojas de cálculo de otros equipos se van a romper en silencio. Encuentra y avisa primero a esos lectores, o trata el campo como público.
- **Cuando renombrar para seguir una convención no añade significado.** Cambiar `customer_id` a `customerId` en un payload solo para ajustarlo a tu convención interna de mayúsculas es ruido. Traduce en la frontera.
- **Cuando el problema real es que el campo guarda dos cosas.** Renombrar solo va a escoger sobre cuál mitad miente el nombre. Divide primero el campo en dos campos.
- **Cuando un renombrado chocaría con trabajo en curso en otras ramas.** Un renombrado en cientos de archivos crea conflictos de merge para todos. Coordina el momento, o usa el enfoque encapsulado y por etapas para que el nombre público cambie en un commit pequeño.

## Patrones relacionados

- [Renombrar variable](../renombrar-variable/): la misma idea para variables locales, donde el ámbito es pequeño y el cambio normalmente es trivial.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): renombra funciones, incluidos los accesores y los parámetros del constructor que exponen un campo.
- [Encapsular registro](../encapsular-registro/): envuelve un registro en accesores para que un campo muy usado se pueda renombrar por etapas.
- [Nombre misterioso](../nombre-misterioso/): el olor de código que atienden la mayoría de los cambios de Renombrar campo.
- [Expandir y contraer](../expandir-y-contraer/): el patrón de migración para renombrar campos que cruzan fronteras de API, de mensajes o de base de datos.
- [Lector tolerante](../lector-tolerante/): los consumidores que ignoran los campos desconocidos hacen seguro añadir el nombre nuevo.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): el vocabulario compartido que deberían seguir los buenos nombres de campos.
- [Migraciones de base de datos versionadas](../migraciones-de-base-de-datos-versionadas/): cómo se despliegan los renombrados de columnas junto con los cambios de código.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 9, «Organizing Data», cubre Rename Field y su mecánica por etapas. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Rename Field», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/renameField.html>
- Danilo Sato, «ParallelChange», martinfowler.com, 2014. El enfoque de expandir, migrar y contraer para cambiar interfaces publicadas. <https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler y Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006. Incluye Rename Column con un periodo de transición para las aplicaciones existentes.
- Pramod Sadalage y Martin Fowler, «Evolutionary Database Design», martinfowler.com. <https://martinfowler.com/articles/evodb.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. La fuente de la idea del lenguaje ubicuo que expresan los buenos nombres de campos.
- Frederick P. Brooks Jr., *The Mythical Man-Month*, edición de aniversario, Addison-Wesley, 1995. Contiene el comentario sobre las tablas y los diagramas de flujo que Fowler cita al motivar esta refactorización.
- Documentación de Visual Studio Code, «Refactoring», incluido Rename Symbol. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, «Mars Climate Orbiter». <https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
