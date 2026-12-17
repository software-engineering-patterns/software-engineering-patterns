---
title: Comentarios
slug: comentarios
category: code-smells
kind: code-smell
summary: Comentarios usados para explicar qué hace un código poco claro, que funcionan como desodorante sobre un código que sería más claro si se refactorizara para decir lo mismo por sí solo.
aliases:
  - Comentarios desodorante
  - Comentarios excesivos
  - Comments
  - Deodorant Comments
  - Excessive Comments
tags:
  - readability
  - naming
  - refactoring
  - code-quality
related:
  - nombre-misterioso
  - función-larga
  - extraer-función
  - cambiar-declaración-de-función
  - introducir-aserción
  - interfaz-que-revela-la-intención
  - registro-de-decisiones-de-arquitectura
  - código-muerto
---
# Comentarios

## Resumen

Los comentarios no son malos. El olor es un uso particular de ellos: un [comentario](https://en.wikipedia.org/wiki/Comment_(computer_programming)) que explica *qué* hace un bloque de código, porque el código mismo es demasiado poco claro para decirlo. En *Refactoring*, Fowler y Beck llaman a los comentarios un olor dulce, y señalan que a menudo se usan como desodorante: un comentario grueso marca el lugar donde el código necesita trabajo. Su consejo es intentar refactorizar primero, para que el comentario sobre, y guardar los comentarios para lo que el código no puede expresar: por qué se tomó una decisión, de qué no estás seguro y qué no debería hacer quien lee.

## Síntomas

- Una función larga dividida en secciones con comentarios (`// validate input`, `// compute discount`, `// save`). Cada comentario es un nombre de función esperando a nacer.
- Comentarios que repiten el código: `// increment retry count` encima de `retries++`.
- Comentarios que explican qué significa una variable críptica: `const t = 86400; // seconds in a day`.
- Comentarios que describen supuestos en los que el código se apoya en silencio: `// items must be sorted by date here`.
- Comentarios que contradicen el código, porque el código cambió y el comentario no.
- Código comentado que se guarda «por si acaso», a menudo sin explicar por qué.
- Bitácoras de cambios, nombres de autores y fechas al inicio de los archivos, duplicando el control de versiones.
- Comentarios de documentación en cada getter trivial (`/** Gets the name. */`), generados por costumbre o por una regla de un linter.

## Por qué perjudica

Un comentario que explica qué hace el código es una segunda copia del mismo conocimiento, en un lenguaje que el compilador no verifica. Cuando el código cambia, nada obliga a que el comentario cambie. Con el tiempo los dos se separan, y un comentario desactualizado es peor que ninguno: quienes leen confían en él, y les dice algo falso. Es el mismo problema de divergencia que hace caro al [Código duplicado](../código-duplicado/).

Los comentarios explicativos también **esconden diseño faltante**. Si necesitas un comentario que diga «este bloque calcula el descuento de fidelización», el código te está diciendo que hay un concepto llamado descuento de fidelización sin nombre en el programa. Dale un nombre (una función, una variable, un tipo) y el concepto se convierte en algo que puedes llamar, probar, buscar y reutilizar. Un comentario le da un nombre solo para quienes lo leen en ese único lugar.

Por último, el ruido cuesta atención. Un archivo donde cada línea está narrada entrena a quienes leen a saltarse los comentarios, así que el único comentario que importa («no reordenes estas llamadas; el proveedor de pagos exige la captura después de la liquidación») se salta junto con el resto.

## Causas

- **Código escrito para funcionar primero, y después explicado en lugar de limpiado.** Comentar es más rápido que refactorizar, así que la explicación se añade encima a la fuerza.
- **Funciones largas y malos nombres.** Los comentarios compensan la [Función larga](../función-larga/) y el [Nombre misterioso](../nombre-misterioso/).
- **Reglas que exigen comentarios en todas partes.** Los estándares de código o los linters que piden un comentario de documentación en cada miembro producen código repetitivo que no dice nada.
- **Hábitos de enseñanza.** Los tutoriales comentan cada línea para principiantes, y ese estilo se traslada al código de producción.
- **Miedo a borrar.** El código comentado y las notas antiguas se quedan porque nadie está seguro de que sea seguro quitarlos.

## Ejemplo

Un servicio de almacén decide si un pedido se puede enviar hoy. La función tiene muchos comentarios, y cada comentario está haciendo trabajo real, que es justo el problema.

```typescript
interface OrderLine { sku: string; quantity: number }
interface Order { id: string; lines: OrderLine[]; placedAt: Date; express: boolean; country: string }

export function canShipToday(order: Order, stock: Map<string, number>, now: Date): boolean {
  // check every line is in stock
  for (const l of order.lines) {
    const q = stock.get(l.sku) ?? 0;
    if (q < l.quantity) return false;
  }

  // cutoff is 14:00 local warehouse time (UTC+1), express gets until 16:00
  const h = (now.getUTCHours() + 1) % 24;
  const c = order.express ? 16 : 14;
  if (h >= c) return false;

  // no shipping on weekends (0 = Sunday, 6 = Saturday)
  const d = new Date(now.getTime() + 3_600_000).getUTCDay();
  if (d === 0 || d === 6) return false;

  // international orders need customs paperwork, which takes until the next day
  // if (order.country !== "DE") return order.placedAt < startOfDay(now);
  if (order.country !== "DE") {
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    start.setTime(start.getTime() - 3_600_000); // midnight local = 23:00 UTC the day before
    return order.placedAt < start;
  }

  return true;
}
```

Cada comentario es una etiqueta para una idea sin nombre: «cada línea está en existencia», «antes de la hora de corte», «un día hábil», «el papeleo de aduanas está listo». Hay una línea comentada que nadie se atreve a borrar, y la aritmética de zonas horarias se repite tres veces con un desfase fijo de una hora que está mal la mitad del año, porque la hora de Europa Central cambia al horario de verano. El comentario sobre UTC+1 hizo que ese bug pareciera deliberado.

Refactorizar con [Extraer función](../extraer-función/) y [Extraer variable](../extraer-variable/) convierte cada comentario en un nombre. La gestión de zonas horarias se mueve a un solo lugar, donde se puede hacer bien. El único comentario que sobrevive explica una razón de negocio que el código no puede expresar.

```typescript
interface OrderLine { sku: string; quantity: number }
interface Order { id: string; lines: OrderLine[]; placedAt: Date; express: boolean; country: string }

const WAREHOUSE_TIME_ZONE = "Europe/Berlin";
const WAREHOUSE_COUNTRY = "DE";
const STANDARD_CUTOFF_HOUR = 14;
const EXPRESS_CUTOFF_HOUR = 16;

function warehouseClock(at: Date): { hour: number; weekday: string; date: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: WAREHOUSE_TIME_ZONE, hour: "numeric", hourCycle: "h23", weekday: "short",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return { hour: Number(get("hour")), weekday: get("weekday"), date: `${get("year")}-${get("month")}-${get("day")}` };
}

function allLinesInStock(order: Order, stock: ReadonlyMap<string, number>): boolean {
  return order.lines.every((line) => (stock.get(line.sku) ?? 0) >= line.quantity);
}

function isBeforeCutoff(order: Order, now: Date): boolean {
  const cutoff = order.express ? EXPRESS_CUTOFF_HOUR : STANDARD_CUTOFF_HOUR;
  return warehouseClock(now).hour < cutoff;
}

function isWarehouseWorkingDay(now: Date): boolean {
  const { weekday } = warehouseClock(now);
  return weekday !== "Sat" && weekday !== "Sun";
}

function customsPaperworkReady(order: Order, now: Date): boolean {
  if (order.country === WAREHOUSE_COUNTRY) return true;
  // The customs broker only processes orders received before the start of the
  // warehouse day, so international orders placed today ship tomorrow.
  return warehouseClock(order.placedAt).date < warehouseClock(now).date;
}

export function canShipToday(order: Order, stock: ReadonlyMap<string, number>, now: Date): boolean {
  return allLinesInStock(order, stock)
    && isWarehouseWorkingDay(now)
    && isBeforeCutoff(order, now)
    && customsPaperworkReady(order, now);
}

// Usage
const stock = new Map([["MUG-BLUE", 40], ["TEA-SENCHA", 3]]);
const order: Order = {
  id: "SO-88213",
  lines: [{ sku: "MUG-BLUE", quantity: 2 }, { sku: "TEA-SENCHA", quantity: 1 }],
  placedAt: new Date("2026-06-09T07:15:00Z"),
  express: false,
  country: "DE",
};
console.log(canShipToday(order, stock, new Date("2026-06-09T10:30:00Z")));
```

La función de nivel superior ahora se lee como la regla de negocio, y cada pieza se puede probar por sí sola. La línea comentada desapareció; el control de versiones la recuerda si alguien la necesita. El comentario sobreviviente es un comentario de *por qué*: registra una restricción externa al código (el proceso del agente de aduanas) que ningún renombramiento podría expresar. Comparar cadenas de fecha ISO funciona porque `YYYY-MM-DD` se ordena lexicográficamente en orden de fecha, que es el tipo de detalle sutil que también podría merecer un comentario corto.

Donde un comentario enuncia un supuesto («aquí los elementos deben estar ordenados»), el mejor movimiento suele ser [Introducir aserción](../introducir-aserción/), para que el supuesto se verifique en lugar de solo enunciarse.

## Refactorizaciones que ayudan

- [Extraer función](../extraer-función/): convierte un bloque comentado en una función con el nombre del comentario.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): renombra una función cuyo comentario explica lo que de verdad hace, para que el nombre lo diga.
- [Extraer variable](../extraer-variable/): reemplaza un comentario que explica una expresión con una variable bien nombrada.
- [Renombrar variable](../renombrar-variable/): reemplaza `t` más un comentario con `secondsPerDay`.
- [Introducir aserción](../introducir-aserción/): reemplaza un comentario que enuncia un supuesto con código que lo verifique.
- [Reemplazar literal mágico](../reemplazar-literal-mágico/): reemplaza un número comentado con una constante con nombre.
- [Eliminar código muerto](../eliminar-código-muerto/): borra el código comentado; el control de versiones conserva el historial.

## Cuándo usarlo

Los comentarios son la herramienta correcta, y no un olor en absoluto, cuando dicen algo que el código no puede decir:

- Por qué se tomó una decisión, sobre todo una sorprendente: un rodeo para un bug de una biblioteca (con un enlace al issue), un requisito regulatorio, una medición de rendimiento.
- Advertencias sobre consecuencias: «cambiar este orden rompe la idempotencia en los reintentos».
- Documentación de API pública (TSDoc, JSDoc) para bibliotecas, que describe contratos, unidades y comportamiento ante errores para personas que nunca van a leer el código fuente.
- Un resumen de un algoritmo de verdad complejo, con una referencia al artículo o a la especificación que implementa.
- Un `TODO` o `FIXME` que tiene seguimiento, fecha o un enlace a un ticket, y que marca con honestidad una deuda conocida.
- Avisos legales como los encabezados de licencia.

## Cuándo no usarlo

Refactoriza en lugar de comentar cuando:

- El comentario describe qué hace un bloque; extráelo y usa el comentario como nombre.
- El comentario explica qué significa una variable o un parámetro; renómbralo.
- El comentario enuncia un supuesto que el código podría verificar.
- El comentario narra línea por línea código obvio.
- El comentario es código comentado, una bitácora de cambios o una atribución que el control de versiones ya registra.
- El comentario se alejó del código; corrígelo o bórralo ya, porque un comentario falso engaña de forma activa.

## Patrones relacionados

- [Nombre misterioso](../nombre-misterioso/): muchos comentarios explicativos existen solo porque un nombre no es claro; corrige el nombre y el comentario se va.
- [Función larga](../función-larga/): los comentarios de sección dentro de una función son la señal clásica de que hay que dividirla.
- [Interfaz que revela la intención](../interfaz-que-revela-la-intención/): el objetivo de diseño de tener nombres que digan qué hace el código, para que quien lee no necesite leer cómo.
- [Código muerto](../código-muerto/): el código comentado es código muerto con ruido extra.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): el lugar para el «por qué» que abarca más de una función, donde un comentario en el código se perdería.
- [Documentación como código](../documentación-como-código/): mantener la documentación en prosa en el control de versiones junto al código, revisada como el código.
- [Diseño por contrato](../diseño-por-contrato/): convierte los comentarios sobre precondiciones y postcondiciones en aserciones verificadas.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «CodeSmell», martinfowler.com, 2006. <https://martinfowler.com/bliki/CodeSmell.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 4, «Comments».
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004, capítulo 32, «Self-Documenting Code».
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. Defiende los comentarios que describen lo que no es obvio a partir del código.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007.
- TSDoc, el estándar de comentarios de documentación para TypeScript. <https://tsdoc.org/>
- Wikipedia, «Comment (computer programming)». <https://en.wikipedia.org/wiki/Comment_(computer_programming)>
- Wikipedia, «Self-documenting code». <https://en.wikipedia.org/wiki/Self-documenting_code>
