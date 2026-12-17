---
title: Pruebas de aprobación
slug: pruebas-de-aprobación
category: testing
kind: pattern
summary: Verifica una salida completa contra una copia aprobada previamente que se guarda junto a la prueba, y deja que una persona apruebe los cambios revisando una diferencia en lugar de escribir aserciones.
aliases:
  - Pruebas de golden master
  - Pruebas de snapshot
  - Approval Testing
  - Golden Master Testing
  - Snapshot Testing
tags:
  - regression-testing
  - legacy-code
  - test-oracle
  - unit-testing
related:
  - prueba-de-caracterización
  - aserción-personalizada
  - prueba-parametrizada
  - pruebas-basadas-en-propiedades
  - objeto-humilde
  - desarrollo-guiado-por-pruebas
  - pruebas-de-mutación
---
# Pruebas de aprobación

## Resumen

En una prueba de aprobación no escribes el valor esperado dentro de la prueba. La prueba convierte el resultado en texto (o en una imagen), lo guarda como un archivo «received» (recibido) y lo compara con un archivo «approved» (aprobado) que se guarda en el control de versiones. Si coinciden, la prueba pasa. Si difieren, la herramienta te muestra una diferencia, y tú arreglas el código o apruebas la nueva salida promoviendo el archivo recibido. Las bibliotecas ApprovalTests de Llewellyn Falco popularizaron el enfoque; las pruebas de snapshot de Jest y Vitest son primas cercanas.

## También conocido como

Pruebas de golden master (golden master testing), sobre todo cuando el archivo aprobado captura la salida de un sistema heredado. Pruebas de snapshot (snapshot testing), el nombre que conoce la mayoría de quienes desarrollan en JavaScript, aunque las herramientas de snapshot difieren en un detalle importante que se cubre más abajo.

## Intención

Abaratar la verificación de salidas complejas y estructuradas dejando que una persona juzgue una vez un resultado generado, guardando ese juicio y haciendo que la máquina compare contra él cada ejecución posterior.

## Problema

Tu servicio de logística imprime albaranes. Un albarán tiene un encabezado con el almacén y el pedido, una tabla de artículos agrupados por ubicación con cantidades y pesos, avisos de materiales peligrosos para baterías y aerosoles, una sección de aduana para los pedidos internacionales y los totales. Necesitas cambiar la lógica de agrupación, y quieres pruebas.

Escribir aserciones para esto es una tortura. Una prueba exhaustiva verificaría docenas de hechos: que la segunda línea tenga el número de pedido, que a la línea de baterías la siga el aviso correcto, que la línea de totales redondee a un decimal. Cada aserción cubre un fragmento, así que la prueba es larga, frágil ante lo que no debe (números de línea exactos) y ciega a todo lo que no menciona. Una línea duplicada por error pasaría. Peor aún, cuando el formato cambia a propósito, tienes que reescribir a mano cada aserción de fragmento.

Mientras tanto, la pregunta que de verdad te importa, «¿este albarán está bien?», una persona la responde en segundos con solo mirarla.

## Contexto y fuerzas

- **La salida es grande y estructurada.** Los informes, los documentos, el HTML generado, las respuestas de API serializadas y las transcripciones de logs son difíciles de describir con un puñado de verificaciones de igualdad.
- **Las personas juzgan bien la corrección a simple vista.** Ver la salida completa revela errores que las aserciones de fragmentos pasan por alto.
- **Los valores esperados son tediosos de escribir.** Copiar un informe de 60 líneas en un literal de prueba es lento y propenso a errores.
- **Los cambios intencionales deben ser baratos.** Cuando el formato cambia a propósito, actualizar la expectativa debería requerir una acción, no una tarde.
- **Los cambios no intencionales deben ser ruidosos.** Cualquier cosa que se mueva en la salida debería hacer fallar la prueba con una diferencia legible.
- **Parte de la salida es inestable.** Las marcas de tiempo, los IDs generados y las colecciones sin orden cambian entre ejecuciones y deben normalizarse.

## Solución

Separa la prueba en tres partes: producir la salida, compararla y aprobarla.

1. **Producir.** La prueba llama al código y convierte el resultado en una forma estable y legible para personas: texto simple, JSON con formato o una imagen. Diseña esta representación para la revisión, porque la gente la va a leer en diferencias.
2. **Limpiar.** Reemplaza los valores inestables (marcas de tiempo, UUIDs, rutas temporales) con marcadores de posición, para que la salida sea determinista.
3. **Comparar.** Escribe la salida en un archivo `*.received.*` y compárala con el archivo `*.approved.*` guardado junto a la prueba. Si son iguales, pasa; el archivo recibido se borra.
4. **Informar.** Ante una diferencia, haz fallar la prueba y abre una [diferencia](https://en.wikipedia.org/wiki/Diff) entre el recibido y el aprobado, en una terminal o en una herramienta de diferencias.
5. **Aprobar.** Si la nueva salida es correcta, quien desarrolla renombra o copia el archivo recibido sobre el aprobado y hace commit. El archivo aprobado ahora registra la nueva expectativa, y la revisión de código ve el cambio como una diferencia legible.

Los participantes son:

- **Sistema bajo prueba**: el código que produce la salida.
- **Impresor**: representa el resultado como texto estable y revisable.
- **Limpiador**: reemplaza los valores no deterministas.
- **Aprobador**: compara los archivos recibido y aprobado.
- **Informador**: le muestra la diferencia a una persona.
- **Archivo aprobado**: el [oráculo de prueba](https://en.wikipedia.org/wiki/Test_oracle) guardado, en el control de versiones.

**Pruebas de aprobación frente a pruebas de snapshot.** El mecanismo es el mismo, pero el comportamiento predeterminado difiere. ApprovalTests falla la primera vez que se ejecuta una prueba, porque no existe un archivo aprobado: alguien debe ver la salida y aprobarla. Las pruebas de snapshot de Jest y Vitest escriben el snapshot automáticamente en la primera ejecución y pasan. Ese comportamiento predeterminado es cómodo y peligroso, porque nada obliga a nadie a leer lo que se registró. Uses la herramienta que uses, adopta la disciplina de aprobación: revisa cada snapshot nuevo o cambiado con el mismo cuidado que el código.

**Pruebas de aprobación frente a pruebas de caracterización.** Una [Prueba de caracterización](../prueba-de-caracterización/) es un propósito: registrar lo que hace hoy el código heredado. Las pruebas de aprobación son un mecanismo, y funcionan también para código nuevo, donde la primera aprobación es un verdadero acto de juicio. Las herramientas de aprobación resultan ser una forma excelente de escribir pruebas de caracterización para salidas grandes.

## Estructura

```mermaid
flowchart LR
    SUT["System under test"] --> Printer["Printer and scrubber"]
    Printer --> Received["slip.received.txt"]
    Approved["slip.approved.txt (in git)"] --> Compare{"Equal?"}
    Received --> Compare
    Compare -->|yes| Pass["Pass, delete received"]
    Compare -->|no| Reporter["Fail and show diff"]
    Reporter --> Human["Developer reviews"]
    Human -->|"output is right"| Approve["Copy received over approved, commit"]
    Human -->|"output is wrong"| Fix["Fix the code"]
```

El archivo aprobado es la única expectativa. Una persona lo escribe una vez, mediante la aprobación, y a partir de ahí la máquina lo hace cumplir. El archivo recibido es transitorio: solo existe mientras una prueba está fallando, y normalmente el control de versiones lo ignora.

## Ejemplo

Una función auxiliar de aprobación mínima muestra la mecánica. Bibliotecas como ApprovalTests para Node.js añaden informadores con herramientas de diferencias, funciones auxiliares para combinaciones y convenciones, pero el núcleo es corto.

```typescript
// approvals.ts
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect } from "vitest";

export type Scrubber = (text: string) => string;

export const scrubIsoTimestamps: Scrubber = (text) =>
  text.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, "<timestamp>");

export const scrubUuids: Scrubber = (text) => {
  const seen = new Map<string, string>();
  return text.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (id) => {
    if (!seen.has(id)) seen.set(id, `<uuid_${seen.size + 1}>`);
    return seen.get(id)!;
  });
};

export function verify(testDir: string, name: string, output: string, scrubbers: Scrubber[] = []): void {
  const dir = path.join(testDir, "approved");
  mkdirSync(dir, { recursive: true });
  const approvedPath = path.join(dir, `${name}.approved.txt`);
  const receivedPath = path.join(dir, `${name}.received.txt`);
  const received = scrubbers.reduce((text, scrub) => scrub(text), output).replace(/\r\n/g, "\n");
  const approved = existsSync(approvedPath) ? readFileSync(approvedPath, "utf8") : "";

  if (received === approved) {
    rmSync(receivedPath, { force: true });
    return;
  }
  writeFileSync(receivedPath, received);
  // Shows a line diff in the test output. To approve: mv the .received.txt file over the .approved.txt file.
  expect(received, `Not approved. Review ${receivedPath}`).toBe(approved);
}
```

El impresor convierte el resultado del dominio en texto diseñado para la revisión. Aquí el generador de albaranes ya produce texto; para una API JSON, el formato con claves ordenadas cumple el mismo papel.

```typescript
// packing-slip.approval.test.ts
import { describe, it } from "vitest";
import { verify, scrubIsoTimestamps, scrubUuids } from "./approvals.js";
import { renderPackingSlip, type Shipment } from "./packing-slip.js";

const here = import.meta.dirname;

const shipment: Shipment = {
  shipmentId: "3f2b8c1e-9a4d-4f7e-8b21-0c5d7e9f1a23",
  orderNumber: "SO-20931",
  warehouse: "Reno NV-2",
  printedAt: new Date(),
  destination: { country: "CA", postalCode: "M5V 2T6" },
  items: [
    { sku: "LAMP-OAK", description: "Oak desk lamp", bin: "C-14", quantity: 1, unitWeightKg: 2.35, hazard: null },
    { sku: "BATT-AA8", description: "AA batteries, 8 pack", bin: "A-02", quantity: 3, unitWeightKg: 0.19, hazard: "lithium" },
    { sku: "BULB-E26", description: "LED bulb E26", bin: "A-02", quantity: 2, unitWeightKg: 0.06, hazard: null },
  ],
};

describe("renderPackingSlip", () => {
  it("prints an international slip with hazard and customs sections", () => {
    verify(here, "international-slip", renderPackingSlip(shipment), [scrubIsoTimestamps, scrubUuids]);
  });
});
```

La primera ejecución falla, porque `international-slip.approved.txt` no existe. Abres el archivo recibido y lo lees como lo haría un preparador de pedidos del almacén.

```text
PACKING SLIP  SO-20931
Shipment <uuid_1>  printed <timestamp>
From: Reno NV-2   To: CA M5V 2T6

BIN A-02
  BATT-AA8  AA batteries, 8 pack     x3   0.57 kg  [LITHIUM]
  BULB-E26  LED bulb E26             x2   0.12 kg
BIN C-14
  LAMP-OAK  Oak desk lamp            x1   2.35 kg

Total weight: 3.0 kg
Hazard notice: contains lithium batteries. Do not ship by air without UN3481 label.
Customs: 3 lines, commercial invoice required.
```

Parece correcto, así que lo renombras a `.approved.txt` y haces commit. Después, cuando alguien cambia la agrupación por ubicación, la prueba falla con una diferencia que muestra exactamente qué líneas se movieron. Si el cambio era intencional, aprobarlo es un renombrado, y quien revisa ve el nuevo albarán en el pull request.

Las **aprobaciones de combinaciones** llevan esto más lejos. En lugar de una entrada, representa en un solo archivo aprobado una tabla de salidas para cada combinación de unos cuantos valores de entrada (nacional e internacional, con y sin materiales peligrosos, un artículo y muchos). ApprovalTests ofrece funciones auxiliares para esto; un par de bucles anidados hace lo mismo con el `verify` de arriba. Un solo archivo documenta entonces docenas de casos, lo que es una forma barata de caracterizar el espacio de entradas del código heredado.

## Cuándo usarlo

- La salida es grande, textual o visual: informes, documentos, correos, componentes generados, payloads de API serializados, código generado.
- Una persona puede juzgar la corrección mirando la salida con más facilidad que listando hechos sobre ella.
- Estás caracterizando código heredado y quieres capturar muchas salidas rápido.
- El formato de la salida cambia a propósito de vez en cuando, y actualizar las expectativas a mano sería costoso.
- A quienes revisan les sirve ver una diferencia de la salida real en los pull requests.

## Cuándo no usarlo

- El resultado es un solo número o un valor pequeño. Una aserción simple es más clara.
- La salida no es determinista y no se puede limpiar para darle una forma estable.
- El equipo aprueba los cambios sin leerlos. Entonces los archivos aprobados pasan a ser un sello automático y las pruebas no demuestran nada. Las herramientas de snapshot que registran automáticamente en la primera ejecución hacen que este fallo sea especialmente fácil.
- Te importa una regla específica más que una representación completa (por ejemplo, «el total es igual a la suma de las líneas»). Enuncia la regla con una [Aserción personalizada](../aserción-personalizada/) o una [propiedad](../pruebas-basadas-en-propiedades/).
- La salida es enorme y cambia con cada función nueva. Las diferencias demasiado grandes para revisar entrenan a la gente a aprobar a ciegas; acota el impresor a la parte que se prueba.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Verifica la salida completa, detectando cambios que ninguna aserción de fragmentos notaría | Cada cambio intencional en la salida significa volver a aprobar archivos |
| Las pruebas son cortas; la expectativa vive en un archivo legible | La calidad de la aprobación depende por completo de la atención de quien revisa |
| Actualizar las expectativas es un renombrado, revisado como diferencia | Los valores inestables necesitan limpiadores, y olvidar uno causa pruebas intermitentes |
| Excelente para caracterizar rápido la salida heredada | Una prueba que falla dice «algo cambió», no qué regla se rompió |
| Los archivos aprobados sirven también de documentación de salidas reales | Los archivos aprobados pueden derivar en miles de líneas que nadie lee |

La tensión central está entre la amplitud y la intención. Una prueba de aprobación verifica todo a la vez, que es por lo que detecta sorpresas; tampoco afirma nada en particular, que es por lo que sus fallos necesitan interpretación humana y por lo que puede fijar errores. Mantén los impresores centrados en lo que trata la prueba, mantén los archivos aprobados lo bastante pequeños para leerlos, y combina las pruebas de aprobación con unas cuantas aserciones que revelen la intención para las reglas que más importan.

## Notas de implementación

- **Diseña el impresor para las diferencias.** Un hecho por línea, un orden estable, columnas alineadas y nada de ruido incidental. Un buen impresor hace que una diferencia que falla se explique sola.
- **Limpia de forma consistente.** Asigna a cada ID distinto un marcador numerado, como hace `scrubUuids`, para que las relaciones entre IDs sigan siendo visibles.
- **Ignora los archivos recibidos en git.** Añade `*.received.*` a `.gitignore` para que nunca se haga commit de ellos por accidente.
- **Normaliza los finales de línea y las codificaciones.** De lo contrario, las máquinas con Windows y con Unix no se ponen de acuerdo sobre salidas idénticas.
- **Prefiere un archivo aprobado por escenario.** Los archivos más pequeños producen diferencias más claras y te permiten ver de un vistazo qué escenario cambió.
- **Trata la aprobación como revisión de código.** Las actualizaciones de snapshots en un pull request merecen el mismo escrutinio que el código; herramientas como `vitest -u` o `jest -u` aceptan todo de una vez, así que úsalas solo después de leer las diferencias.
- **Separa la representación de la lógica.** Una frontera de [Objeto humilde](../objeto-humilde/) mantiene el formato en un solo lugar fácil de aprobar, mientras las reglas de negocio reciben pruebas convencionales.

## Usos conocidos

- ApprovalTests, creado por Llewellyn Falco, está disponible para Java, C#, Python, C++, Node.js y otras plataformas.
- Verify, una biblioteca de snapshots para .NET, usa archivos received y verified con el mismo estilo.
- Las pruebas de snapshot de Jest y Vitest (`toMatchSnapshot`, `toMatchInlineSnapshot` y `toMatchFileSnapshot` de Vitest) aplican la idea a JavaScript y TypeScript, con registro automático.
- Insta ofrece pruebas de snapshot para Rust con un comando de revisión interactivo.
- TextTest compara la salida de texto y los logs de un programa contra versiones aceptadas para las pruebas de aceptación.

## Patrones relacionados

- [Prueba de caracterización](../prueba-de-caracterización/): el propósito al que más a menudo sirven las pruebas de aprobación en el código heredado.
- [Aserción personalizada](../aserción-personalizada/): enuncia una regla específica; complementa a las pruebas de aprobación que verifican salidas completas.
- [Prueba parametrizada](../prueba-parametrizada/): una tabla de entradas; las aprobaciones de combinaciones ponen todas las salidas en un solo archivo.
- [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/): verifican reglas generales sobre entradas generadas en lugar de salidas específicas registradas.
- [Objeto humilde](../objeto-humilde/): aísla la presentación para que se pueda aprobar por separado de la lógica.
- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): las pruebas de aprobación también pueden guiar el diseño, aprobando la primera salida correcta.
- [Pruebas de mutación](../pruebas-de-mutación/): verifican si las salidas aprobadas son sensibles a la lógica que te importa.

## Referencias y lecturas adicionales

- Sitio del proyecto ApprovalTests, que incluye documentación y recursos de Llewellyn Falco y otros colaboradores. <https://approvaltests.com/>
- ApprovalTests para Node.js. <https://github.com/approvals/Approvals.NodeJS>
- Documentación de Jest, «Snapshot Testing». <https://jestjs.io/docs/snapshot-testing>
- Documentación de Vitest, «Snapshot». <https://vitest.dev/guide/snapshot>
- Verify (pruebas de snapshot para .NET). <https://github.com/VerifyTests/Verify>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Emily Bache, Gilded Rose Refactoring Kata, que incluye puntos de partida con pruebas de aprobación en varios lenguajes. <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- TextTest. <https://texttest.org/>
- Wikipedia, «Test oracle». <https://en.wikipedia.org/wiki/Test_oracle>
