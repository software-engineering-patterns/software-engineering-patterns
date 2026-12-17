---
title: Dividir fase
slug: dividir-fase
category: refactorings
kind: refactoring
summary: Divide el código que hace dos cosas distintas en secuencia en dos fases unidas por una estructura de datos intermedia explícita, para que cada fase se pueda entender y cambiar por sí sola.
aliases:
  - Split Phase
tags:
  - refactoring
  - decomposition
  - separation-of-concerns
  - functions
related:
  - extraer-función
  - combinar-funciones-en-transformación
  - dividir-bucle
  - cambio-divergente
  - función-larga
  - separación-de-responsabilidades
  - tuberías-y-filtros
  - reemplazar-función-con-comando
---
# Dividir fase

## Resumen

Dividir fase toma un fragmento de código que atiende dos asuntos distintos uno tras otro, como analizar una entrada y después hacer cálculos con ella, y los separa en dos fases secuenciales. La primera fase produce una estructura de datos intermedia; la segunda consume solo esa estructura. Entonces cada fase se puede leer, probar y cambiar sin pensar en la otra. Martin Fowler la añadió al catálogo en la segunda edición de *Refactoring*, y es el equivalente como refactorización de la forma en que se construye un [compilador](https://en.wikipedia.org/wiki/Compiler).

## Motivación

Cuando un fragmento de código mezcla dos temas, cada cambio a cualquiera de los dos requiere que entiendas ambos. La señal favorita de Fowler es el código que primero organiza sus entradas en una forma utilizable y después hace el trabajo real. Analizar una solicitud y calcular el precio de un pedido. Leer un archivo CSV y resumirlo. Cargar una configuración y aplicarla. Las dos mitades tienen razones distintas para cambiar: el formato de entrada cambia cuando un socio actualiza su API, la lógica de negocio cambia cuando el equipo de precios actualiza sus reglas. Esa combinación es el olor [Cambio divergente](../cambio-divergente/) a nivel de función.

La corrección más limpia es una frontera firme. La fase uno convierte la entrada desordenada del mundo exterior en una estructura intermedia limpia, tipada y validada. La fase dos trabaja solo con esa estructura y no sabe nada de dónde vino. Los compiladores siempre se han construido así: el [análisis léxico](https://en.wikipedia.org/wiki/Lexical_analysis) convierte el texto en tokens, el análisis sintáctico convierte los tokens en un [árbol de sintaxis abstracta](https://en.wikipedia.org/wiki/Abstract_syntax_tree), y las fases posteriores optimizan y generan código a partir del árbol. Cada fase es un programa pequeño con un solo trabajo y una entrada y una salida bien definidas.

No necesitas un problema del tamaño de un compilador para beneficiarte. Aparecen tres ganancias incluso en funciones pequeñas:

- **Cada fase se puede probar por sí sola.** El cálculo se puede probar con objetos simples, sin construir cadenas JSON ni solicitudes HTTP. El analizador se puede probar sin conocer las reglas de negocio.
- **Las fases pasan a ser reemplazables.** En cuanto el cálculo de precios recibe una estructura intermedia, un segundo camino de entrada (una importación por lotes desde CSV, un mensaje de una cola) solo necesita una primera fase nueva.
- **La estructura intermedia documenta el contrato.** Su tipo dice exactamente lo que necesita la segunda fase, que a menudo es menos de lo que contiene la entrada cruda y siempre es más limpio.

Esta es la hermana mayor de [Extraer función](../extraer-función/). Extraer función nombra un fragmento; Dividir fase separa toda una función siguiendo una costura, y la estructura de datos intermedia es lo que hace real la separación. Sin ella tendrías dos funciones que todavía se pasan la misma entrada cruda, con la segunda dependiendo en silencio de detalles que la primera debía esconder. También difiere de [Dividir bucle](../dividir-bucle/), que separa dos actividades que comparten un bucle en lugar de dos etapas que se ejecutan una tras otra.

## Mecánica

Estos pasos siguen la segunda edición de *Refactoring*. Ejecuta las pruebas después de cada paso.

1. **Extrae el código de la segunda fase a su propia función** con [Extraer función](../extraer-función/). Al principio recibe los parámetros que necesite, incluidas las entradas crudas.
2. **Introduce una estructura de datos intermedia** y añádela como argumento extra a la función extraída. Empieza vacía.
3. **Examina cada parámetro de la función de la segunda fase.** Si un parámetro es algo que la primera fase calcula o deriva, muévelo a la estructura intermedia y haz que la segunda fase lo lea de ahí. Quita el parámetro. Repite hasta que la segunda fase reciba solo la estructura intermedia (y cualquier dependencia genuina propia, como una tabla de tarifas).
4. **Fíjate en el código de la segunda fase que todavía se mete en la entrada cruda.** Cada uno de esos usos es una pieza de trabajo de la primera fase escondida en la segunda. Mueve el cálculo a la primera fase y pasa el resultado a través de la estructura intermedia.
5. **Extrae el código de la primera fase a su propia función** que devuelva la estructura intermedia.

En una división más grande, la primera fase se puede convertir en un objeto propio (usando [Reemplazar función con comando](../reemplazar-función-con-comando/)) cuando necesita varias funciones auxiliares y estado compartido.

## Ejemplo

Un servicio de logística expone un endpoint HTTP que cotiza el precio de enviar un conjunto de paquetes. El cuerpo del gestor llega como JSON desde muchos clientes distintos, algunos de los cuales envían los pesos como cadenas.

```typescript
type Zone = "domestic" | "eu" | "world";

interface RateCard {
  baseCents: Record<Zone, number>;
  perKgCents: Record<Zone, number>;
  remoteSurchargeCents: number;
}

const EU_COUNTRIES = new Set(["AT", "BE", "DE", "DK", "ES", "FI", "FR", "IE", "IT", "NL", "PL", "PT", "SE"]);
const REMOTE_ZIP_PREFIXES = ["995", "996", "967", "968"]; // Alaska and Hawaii

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const country = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  let totalGrams = 0;
  for (const parcel of parcels) {
    const grams = Number((parcel as { weightGrams?: unknown }).weightGrams);
    if (!Number.isFinite(grams) || grams <= 0) throw new Error("Each parcel needs a positive weightGrams");
    totalGrams += grams;
  }

  const zone: Zone = country === "US" ? "domestic" : EU_COUNTRIES.has(country) ? "eu" : "world";
  let totalCents = rates.baseCents[zone] + Math.ceil(totalGrams / 1000) * rates.perKgCents[zone];

  const postcode = String(raw.postcode ?? "").trim();
  if (zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => postcode.startsWith(p))) {
    totalCents += rates.remoteSurchargeCents;
  }
  return { zone, totalCents };
}
```

Están pasando dos cosas: decodificar una solicitud no fiable y aplicar reglas de precios. Fíjate en el código postal: la lógica de precios cerca del final lee `raw.postcode` directamente, así que el cálculo de precios todavía depende del formato de la solicitud. Ahora el negocio quiere un trabajo por lotes nocturno que cotice envíos desde un archivo CSV. Reutilizar esta función significaría disfrazar las filas del CSV como cuerpos JSON falsos.

**Paso 1: extrae la segunda fase.** Saca el código de precios a `priceShipment`. Por ahora recibe los valores crudos que usaba.

**Pasos 2 y 3: introduce la estructura intermedia y mueve los parámetros a ella.** Define lo que el cálculo de precios de verdad necesita: un país, un código postal y un peso total. El país, el peso y el código postal se mueven a la estructura uno a la vez, con las pruebas ejecutándose después de cada movimiento.

```typescript
export interface ShipmentRequest {
  readonly destinationCountry: string; // ISO 3166-1 alpha-2, uppercase
  readonly postcode: string;
  readonly totalWeightGrams: number;
}
```

**Paso 4: recoge a los rezagados.** La búsqueda del código postal leía de `raw`. Recortarlo y darle un valor predeterminado es trabajo de decodificación, así que esa parte se mueve a la primera fase. Lo que queda en el cálculo de precios es la regla de negocio sobre las zonas remotas.

**Paso 5: extrae la primera fase.** Lo que queda en el gestor pasa a ser `parseShipmentRequest`, que devuelve la estructura intermedia.

```typescript
// Phase 1: decode untrusted input into a validated ShipmentRequest.
export function parseShipmentRequest(body: unknown): ShipmentRequest {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const destinationCountry = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(destinationCountry)) {
    throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);
  }

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  const weights = parcels.map((parcel) => Number((parcel as { weightGrams?: unknown }).weightGrams));
  if (weights.some((g) => !Number.isFinite(g) || g <= 0)) throw new Error("Each parcel needs a positive weightGrams");

  return {
    destinationCountry,
    postcode: String(raw.postcode ?? "").trim(),
    totalWeightGrams: weights.reduce((sum, g) => sum + g, 0),
  };
}

// Phase 2: apply pricing rules to a clean request. No knowledge of JSON or HTTP.
export function priceShipment(request: ShipmentRequest, rates: RateCard): { zone: Zone; totalCents: number } {
  const zone = zoneFor(request.destinationCountry);
  const billableKg = Math.ceil(request.totalWeightGrams / 1000);
  const remote = zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => request.postcode.startsWith(p));

  const totalCents =
    rates.baseCents[zone] + billableKg * rates.perKgCents[zone] + (remote ? rates.remoteSurchargeCents : 0);
  return { zone, totalCents };
}

function zoneFor(country: string): Zone {
  if (country === "US") return "domestic";
  return EU_COUNTRIES.has(country) ? "eu" : "world";
}

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  return priceShipment(parseShipmentRequest(body), rates);
}
```

El comportamiento del gestor HTTP no cambió. El nuevo trabajo por lotes solo necesita una primera fase propia:

```typescript
// Phase 1 for a different input format: one CSV row per shipment.
function parseCsvRow(line: string): ShipmentRequest {
  const [country = "", postcode = "", grams = ""] = line.split(",").map((s) => s.trim());
  const totalWeightGrams = Number(grams);
  if (!Number.isFinite(totalWeightGrams) || totalWeightGrams <= 0) throw new Error(`Bad weight in row: ${line}`);
  return { destinationCountry: country.toUpperCase(), postcode, totalWeightGrams };
}

declare const csvText: string;
declare const currentRates: RateCard;

const quotes = csvText
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map((line) => priceShipment(parseCsvRow(line), currentRates));
```

Y las reglas de precios se pueden probar con objetos simples: `priceShipment({ destinationCountry: "US", postcode: "99501", totalWeightGrams: 2_300 }, rates)` verifica el recargo de Alaska sin construir un cuerpo de solicitud.

## Cuándo usarlo

- **Cuando una función primero prepara o decodifica su entrada, y después calcula con ella.** Analizar y después calcular precios, cargar y después validar, leer y después resumir.
- **Cuando las dos mitades cambian por razones distintas.** Que los cambios de formato y los cambios de reglas caigan en la misma función es el olor [Cambio divergente](../cambio-divergente/).
- **Cuando necesitas una segunda fuente de entrada o un segundo destino de salida.** Una división te deja añadir un analizador de CSV, un consumidor de cola o un renderizador distinto junto al existente, compartiendo la otra fase.
- **Cuando quieres probar las reglas de negocio sin construir entrada cruda.** La estructura intermedia hace que los datos de prueba sean cortos y legibles.
- **Cuando una [Función larga](../función-larga/) tiene una forma obvia de «primero hacemos esto, después hacemos aquello».** Divide las fases antes de extraer piezas más pequeñas dentro de cada una.
- **Cuando separas el cálculo de la presentación.** Calcula un modelo de resultado, y después renderízalo como texto, HTML o PDF en una segunda fase.

## Cuándo no usarlo

- **Cuando las «fases» están muy entrelazadas.** Si cada paso del cálculo necesita un fragmento distinto de la entrada cruda de una forma que no se puede precalcular, forzar una estructura intermedia produce una copia de la entrada cruda con otro nombre. Busca primero otra costura, o usa [Deslizar sentencias](../deslizar-sentencias/) para ver si el código se puede reagrupar.
- **Cuando la estructura intermedia sería enorme y pasajera para una función diminuta.** Una función de diez líneas que lee dos campos y los multiplica no necesita dos fases ni un tipo nuevo.
- **Cuando importan la memoria o el streaming.** Materializar toda la estructura intermedia antes de que empiece la segunda fase puede ser un error con entradas muy grandes. En su lugar, pasa los registros por las dos fases uno a la vez, o usa un diseño de [Tuberías y filtros](../tuberías-y-filtros/).
- **Cuando la entrada ya llega limpia y tipada.** Si un framework ya validó y tipó la solicitud por ti, la primera fase quizá ya exista; dividir otra vez añade una capa sin beneficio.
- **Cuando no estás seguro de dónde está la costura.** Una división equivocada crea una estructura intermedia por la que pelean las dos fases. Extrae primero funciones más pequeñas, y deja que la costura se revele.

## Patrones relacionados

- [Extraer función](../extraer-función/): el bloque de construcción; Dividir fase es una serie coordinada de extracciones unidas por una estructura de datos intermedia.
- [Combinar funciones en transformación](../combinar-funciones-en-transformación/): una transformación que produce una estructura nueva a menudo se convierte en la primera fase.
- [Dividir bucle](../dividir-bucle/): separa dos actividades que comparten un bucle, mientras que Dividir fase separa dos etapas en secuencia.
- [Cambio divergente](../cambio-divergente/): el olor de una unidad que cambia por razones sin relación, que Dividir fase cura.
- [Función larga](../función-larga/): un anfitrión frecuente de dos fases esperando a separarse.
- [Separación de responsabilidades](../separación-de-responsabilidades/): el principio que la refactorización aplica a escala de función.
- [Tuberías y filtros](../tuberías-y-filtros/): el patrón arquitectónico de encadenar muchas fases; Dividir fase es la refactorización que te lleva de una a dos.
- [Reemplazar función con comando](../reemplazar-función-con-comando/): convierte una primera fase compleja en un objeto con sus propios auxiliares y estado.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 presenta Split Phase, con ejemplos del cálculo de precios de un pedido y de un programa de línea de comandos. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Split Phase», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/splitPhase.html>
- Alfred V. Aho, Monica S. Lam, Ravi Sethi y Jeffrey D. Ullman, *Compilers: Principles, Techniques, and Tools*, 2.ª edición, Addison-Wesley, 2006. La descripción clásica de un programa organizado en fases con representaciones intermedias.
- Edsger W. Dijkstra, «On the role of scientific thought», EWD 447, 1974. El ensayo que presentó la frase «separation of concerns» (separación de responsabilidades). <https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El patrón Pipes and Filters, la generalización de varias etapas.
- Alexis King, «Parse, don't validate», 2019. Un argumento a favor de convertir la entrada no fiable en tipos precisos en una primera fase. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia, «Compiler». <https://en.wikipedia.org/wiki/Compiler>
