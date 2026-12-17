---
title: Mover sentencias a la función
slug: mover-sentencias-a-la-función
category: refactorings
kind: refactoring
summary: Cuando las mismas sentencias se ejecutan cada vez que se llama a una función, muévelas dentro de esa función para que el código repetido viva en un solo lugar.
aliases:
  - Move Statements into Function
tags:
  - refactoring
  - duplication
  - functions
related:
  - mover-sentencias-a-los-llamadores
  - extraer-función
  - integrar-función
  - deslizar-sentencias
  - cambiar-declaración-de-función
  - código-duplicado
  - reemplazar-código-en-línea-con-llamada-a-función
  - cirugía-de-escopeta
---
# Mover sentencias a la función

## Resumen

Mover sentencias a la función toma las sentencias que aparecen junto a cada llamada de una función y las mueve dentro de esa función. Si cada llamador de `renderShipment` añade la misma línea de seguimiento justo después de llamarla, la línea de seguimiento en realidad es parte de mostrar un envío, y debería vivir ahí. El resultado es una sola copia del código en lugar de muchas, y una función cuyo nombre ahora cubre todo lo que siempre pasa junto. Se añadió en la segunda edición de *Refactoring* de Martin Fowler; su inversa es [Mover sentencias a los llamadores](../mover-sentencias-a-los-llamadores/).

## Motivación

Quitar el [Código duplicado](../código-duplicado/) es una de las cosas más útiles que puede hacer una refactorización. La regla de Fowler para este caso es simple: si ves el mismo código ejecutarse cada vez que llamas a una función en particular, busca combinar ese código repetido dentro de la propia función. Así cualquier cambio futuro al código repetido ocurre en un solo lugar y cada llamador lo recibe.

Esto difiere de [Extraer función](../extraer-función/) en dónde terminan las sentencias duplicadas. Extraer función crea una función nueva alrededor de un fragmento. Mover sentencias a la función integra el fragmento en una función que ya existe, porque el fragmento en realidad es parte de lo que hace esa función. Las dos reducen la duplicación; la pregunta es si las sentencias forman un concepto nuevo (extraer) o completan uno existente (mover dentro).

Señales de que la necesitas:

- **Cada llamada tiene el mismo preámbulo o epílogo.** Una validación antes de la llamada, una línea de log después, un encabezado emitido antes de la salida propia de la función.
- **Una corrección de bug se tuvo que repetir en cada llamada.** Cuando cambió el formato de la URL de seguimiento, alguien editó cinco archivos. Esa es la [Cirugía de escopeta](../cirugía-de-escopeta/), y mover dentro las sentencias compartidas la habría convertido en una sola edición.
- **Los llamadores nuevos siguen olvidando el paso extra.** Si llamar a `chargeCard` solo es correcto cuando también llamas primero a `recordPaymentAttempt`, el contrato de la función está incompleto. Mover dentro el paso obligatorio quita una trampa para la siguiente persona desarrolladora.
- **El nombre de la función ya promete el comportamiento extra.** Una función llamada `renderShipment` que omite la línea de seguimiento, que después cada llamador añade, no cumple lo que su nombre promete.

La condición que importa es *siempre*. Si las sentencias acompañan cada llamada, pertenecen dentro. Si acompañan la mayoría de las llamadas y algunos llamadores hacen algo distinto, moverlas dentro obligaría a esos llamadores a deshacer el trabajo o a pasar un indicador, y un parámetro indicador es un olor en sí mismo (ver [Eliminar argumento bandera](../eliminar-argumento-bandera/)). En ese caso, déjalas fuera, o extrae la combinación común a una función nueva que viva junto a la antigua.

También vale la pena repetir que «igual» significa igual en significado, no solo en texto. Dos llamadas que escriben `log.info(...)` después de la llamada, pero registran eventos distintos por razones distintas, no son duplicados.

## Mecánica

1. **Pon las sentencias repetidas junto a la llamada.** Si no están adyacentes a la llamada en cada llamador, usa [Deslizar sentencias](../deslizar-sentencias/) para moverlas ahí, verificando que nada de lo que está en medio dependa de su orden.
2. **Si la función destino tiene un solo llamador,** corta las sentencias del llamador, pégalas en la función y prueba. Terminaste.
3. **Si no, en un llamador, aplica [Extraer función](../extraer-función/) a la llamada más las sentencias que quieres mover.** Dale a la función nueva un nombre temporal fácil de buscar, como `zzNewRenderShipment`.
4. **Convierte cada uno de los demás llamadores para que use la función nueva.** Prueba después de cada uno.
5. **Cuando todos los llamadores usen la función nueva, integra la función original en ella** con [Integrar función](../integrar-función/). Su cuerpo ahora queda dentro de la función nueva, junto a las sentencias movidas.
6. **Renombra la función nueva con el nombre original** con [Cambiar declaración de función](../cambiar-declaración-de-función/), o con un mejor nombre si la responsabilidad ampliada lo merece. Prueba.

La secuencia de extraer, integrar y renombrar parece un rodeo para un ejemplo pequeño, pero mantiene cada paso pequeño y siempre en verde. Cuando hay muchos llamadores, también te deja migrarlos uno a la vez, en varios commits si hace falta.

## Ejemplo

Una empresa de logística envía actualizaciones de envíos por tres canales: correo, una página web para el cliente y una hoja de embalaje impresa. Cada canal llama a una función compartida para mostrar las líneas del envío, y después cada uno añade una línea de seguimiento.

```typescript
interface Parcel {
  trackingNumber: string;
  weightGrams: number;
}

interface Shipment {
  id: string;
  carrierName: string;
  trackingBaseUrl: string;
  shippedAt: Date;
  parcels: Parcel[];
}

export function renderShipment(shipment: Shipment): string[] {
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
  ];
}

export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  const lines = [`Hi ${customerName}, your order is on its way.`, ""];
  lines.push(...renderShipment(shipment));
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  lines.push("", "Thanks for shopping with us.");
  return lines.join("\n");
}

export function shipmentStatusPage(shipment: Shipment): string {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines.join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  const header = `Packed at ${warehouse}`;
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return [header, ...lines].join("\n");
}
```

La línea de seguimiento es idéntica en los tres lugares, siempre sigue a la llamada y claramente es parte de describir un envío. También tiene un bug latente: solo sigue el primer paquete. Corrígelo en tres lugares y se te va a pasar uno. Muévela dentro primero, y después corrígela una vez.

**Paso 1: desliza.** Las sentencias ya están adyacentes a la llamada en cada llamador. En `packingSlip`, la línea `header` va antes de la llamada y no interactúa con ella, así que no hace falta deslizar.

**Paso 2: extrae la llamada más las sentencias en un llamador.** En `shipmentStatusPage`:

```typescript
export function shipmentStatusPage(shipment: Shipment): string {
  return zzNewRenderShipment(shipment).join("\n");
}

function zzNewRenderShipment(shipment: Shipment): string[] {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines;
}
```

**Paso 3: convierte los demás llamadores.** Prueba después de cada uno.

```typescript
export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  return [
    `Hi ${customerName}, your order is on its way.`,
    "",
    ...zzNewRenderShipment(shipment),
    "",
    "Thanks for shopping with us.",
  ].join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  return [`Packed at ${warehouse}`, ...zzNewRenderShipment(shipment)].join("\n");
}
```

**Paso 4: integra la original en la función nueva, y después renombra.** Ya nada llama directamente al antiguo `renderShipment`, así que su cuerpo se mueve a la función nueva, y la función nueva adopta el nombre antiguo.

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const firstParcel = shipment.parcels[0];
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
    `Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(firstParcel?.trackingNumber ?? "")}`,
  ];
}
```

Cada llamador ahora produce exactamente el mismo texto que antes. Las pruebas siguen pasando, y ese es el commit.

**Paso 5, un cambio aparte: corrige el bug una vez.** Con la línea de seguimiento en un solo lugar, darle a cada paquete su propio enlace es una sola edición revisable.

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const trackingUrl = (parcel: Parcel) => `${shipment.trackingBaseUrl}${encodeURIComponent(parcel.trackingNumber)}`;
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map(
      (parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg): ${trackingUrl(parcel)}`,
    ),
  ];
}

const shipment: Shipment = {
  id: "SHP-30051",
  carrierName: "Northwind Freight",
  trackingBaseUrl: "https://track.example.com/?n=",
  shippedAt: new Date("2026-09-02T15:40:00Z"),
  parcels: [
    { trackingNumber: "NW1029384", weightGrams: 2_300 },
    { trackingNumber: "NW1029385", weightGrams: 850 },
  ],
};
console.log(packingSlip(shipment, "Reno DC"));
```

Mantener la refactorización y la corrección en commits separados importa. El primer commit conserva el comportamiento de forma demostrable: las pruebas no cambiaron. El segundo cambia el comportamiento a propósito, y los cambios de pruebas que incluye documentan exactamente qué cambió.

## Cuándo usarlo

- **Cuando las mismas sentencias acompañan cada llamada a una función.** Intégralas para que vivan en un solo lugar.
- **Cuando los llamadores tienen que recordar un paso extra para usar una función correctamente.** Mover el paso dentro hace que el uso correcto sea el único uso.
- **Cuando un cambio a las sentencias compartidas sigue tocando varios archivos.** Consolídalas antes del siguiente cambio.
- **Cuando estás a punto de corregir un bug en código repetido.** Mueve primero las copias a un solo lugar, y después corrígelo una vez.
- **Cuando el nombre de la función ya describe el comportamiento más amplio.** Las sentencias movidas terminan lo que el nombre prometía.

## Cuándo no usarlo

- **Cuando solo algunos llamadores ejecutan las sentencias.** Moverlas dentro obliga a los demás a sortearlas, normalmente con un indicador. Déjalas fuera, o crea una segunda función que combine la llamada y las sentencias para los llamadores que quieren las dos.
- **Cuando las sentencias se parecen pero significan cosas distintas.** La similitud textual no es duplicación. Si dos llamadores podrían razonablemente divergir después, déjalos separados.
- **Cuando las sentencias pertenecen a otro nivel de abstracción.** Una función de formato de bajo nivel no debería empezar a escribir logs de auditoría porque todos los llamadores actuales registran algo después. En su lugar, extrae una función de más alto nivel que haga las dos cosas.
- **Cuando la función destino es una utilidad estable y compartida.** Mover sentencias específicas de la aplicación a una función de biblioteca muy usada acopla a cada otro usuario de esa biblioteca con tu asunto.
- **Cuando las sentencias tienen efectos secundarios cuyo momento les importa a los llamadores.** Si un llamador depende, por ejemplo, de que la línea de log se escriba después de que se confirme su propia transacción, mover la línea a la función cambia ese orden.

## Refactorización inversa

[Mover sentencias a los llamadores](../mover-sentencias-a-los-llamadores/) es la inversa exacta. Úsala cuando los llamadores de una función empiezan a necesitar variaciones distintas de algunas de las sentencias que tiene dentro. Las dos suelen alternarse a lo largo de la vida de un código: el comportamiento se mueve a una función cuando pasa a ser común, y vuelve a salir cuando deja de serlo.

## Patrones relacionados

- [Mover sentencias a los llamadores](../mover-sentencias-a-los-llamadores/): la inversa, para cuando el comportamiento compartido empieza a variar entre llamadores.
- [Extraer función](../extraer-función/): crea una función nueva alrededor de un fragmento; esta refactorización la usa como paso intermedio.
- [Integrar función](../integrar-función/): integra la función original en la nueva durante la mecánica.
- [Deslizar sentencias](../deslizar-sentencias/): pone las sentencias repetidas junto a la llamada antes de moverlas.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): le devuelve a la función combinada su nombre original, o uno mejor.
- [Código duplicado](../código-duplicado/): el olor que quita esta refactorización cuando la duplicación está alrededor de una llamada.
- [Reemplazar código en línea con llamada a función](../reemplazar-código-en-línea-con-llamada-a-función/): gestiona la duplicación del cuerpo de una función en otro sitio, en lugar de la duplicación alrededor de sus llamadas.
- [Cirugía de escopeta](../cirugía-de-escopeta/): el código repetido en las llamadas es una de las causas de las ediciones que tocan muchos archivos.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Move Statements into Function y su inversa aparecen en el capítulo sobre mover características. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Move Statements into Function», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/moveStatementsIntoFunction.html>
- Martin Fowler, «Changes for the 2nd Edition of Refactoring», martinfowler.com. Lista las refactorizaciones que fueron nuevas en la segunda edición. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, edición de aniversario de 20 años, Addison-Wesley, 2019. El principio DRY, que esta refactorización aplica al código alrededor de una llamada.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Habla de mantener juntos la lógica y los datos sobre los que trabaja, y del coste del código repetido.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Técnicas para poner bajo prueba las llamadas antes de consolidarlas.
- Wikipedia, «Don't repeat yourself». <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
