---
title: Salida estructurada
slug: salida-estructurada
category: ai-and-ml
kind: pattern
summary: Haz que un modelo de lenguaje devuelva datos que cumplan con un esquema declarado, y luego interprétalos y valídalos, para que el código pueda consumir la salida del modelo con la misma confiabilidad que la respuesta de una API.
aliases:
  - Modo JSON
  - Decodificación restringida
  - Generación guiada por esquema
  - Structured Output
  - JSON Mode
  - Constrained Decoding
  - Schema-Guided Generation
tags:
  - llm
  - json-schema
  - data-extraction
  - validation
related:
  - uso-de-herramientas
  - barandillas
  - analiza-no-valides
  - prompting-con-pocos-ejemplos
  - prompting-de-cadena-de-pensamiento
  - lector-tolerante
  - validación-de-entradas
  - diseño-por-contrato
---
# Salida estructurada

## Resumen

La salida estructurada hace que un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) produzca datos legibles por máquina, por lo general [JSON](https://en.wikipedia.org/wiki/JSON), que coinciden con un esquema que declaras. Las APIs de modelos modernas pueden hacer cumplir el esquema durante la generación; aun así interpretas el resultado en valores tipados y verificas las reglas de negocio que un esquema no puede expresar. El modelo se vuelve un componente con un contrato en lugar de una fuente de texto que tienes que raspar.

## También conocido como

Modo JSON (JSON Mode), decodificación restringida (Constrained Decoding), generación guiada por esquema (Schema-Guided Generation). Los proveedores usan nombres como «structured outputs», «response format» y «JSON schema mode». Las llamadas a herramientas (llamadas a funciones) son un mecanismo muy relacionado que también produce argumentos con la forma de un esquema.

## Intención

Convertir la salida libre del modelo en datos tipados que el código posterior pueda consumir sin una interpretación de texto frágil, y hacer de la forma de esos datos un contrato revisado y versionado.

## Problema

Tu equipo de cuentas por pagar recibe facturas de proveedores como PDFs y correos. Quieres que un modelo extraiga el proveedor, el número de factura, las fechas, la moneda, las partidas y el total, para que los datos fluyan al sistema de pagos.

La primera versión le pide al modelo «devuelve los campos como JSON». Casi siempre funciona. Luego empiezan las fallas. A veces el JSON viene envuelto en un bloque de código Markdown. A veces el modelo agrega una oración amigable antes. Una respuesta usa `invoice_no` en lugar de `invoiceNumber`. Otra escribe el total como `"1,250.00 EUR"` en lugar de un número. Una factura larga se corta a la mitad de un arreglo porque llegó al límite de tokens, dejando JSON inválido. Cada corrección es otra expresión regular u otra oración en el prompt, y cada actualización del modelo rompe algo distinto.

Peor son las salidas que se interpretan bien y están mal: una fecha de vencimiento anterior a la fecha de emisión, partidas que no suman el total, un código de moneda que no existe. El texto que parece datos no es datos hasta que algo lo verificó.

## Contexto y fuerzas

- **El código necesita formas exactas.** Un sistema de pagos no puede aceptar «más o menos un objeto con aproximadamente estas claves».
- **Los modelos están entrenados para ser útiles en prosa.** Sin restricciones agregan comentarios, formato y variaciones en los nombres.
- **Los esquemas son un contrato familiar.** [JSON Schema](https://json-schema.org/) y las definiciones de tipos ya son la forma en que los servicios se describen datos entre sí.
- **Las restricciones pueden costar calidad.** Tam y sus colegas (2024) reportaron que las restricciones estrictas de formato pueden reducir el desempeño de razonamiento en algunas tareas.
- **Un esquema no puede capturar todas las reglas.** Las restricciones entre campos (los totales coinciden con las partidas, las fechas en orden) necesitan código.
- **El soporte de esquemas varía.** Los proveedores soportan distintos subconjuntos de JSON Schema, y los modos restringidos tienen sus propios límites en funcionalidades como la recursión o ciertas palabras clave.

## Solución

Declara la forma de la salida una sola vez, en código, y úsala en tres lugares: para decirle al modelo qué producir, para restringir la generación donde la API lo soporte y para validar lo que devuelve.

Los niveles de cumplimiento, del más débil al más fuerte:

1. **Formato pedido en el prompt**: describe el esquema en el prompt, quizá con ejemplos de [Prompting con pocos ejemplos](../prompting-con-pocos-ejemplos/). Mejor que nada; sin garantía.
2. **Modo JSON**: la API garantiza JSON sintácticamente válido, pero no tu esquema.
3. **Decodificación restringida por esquema**: la API acepta un JSON Schema y restringe el muestreo de tokens para que la salida deba cumplirlo. Por debajo, el esquema se compila en una gramática o una máquina de estados, y en cada paso se enmascaran los tokens que lo violarían (Willard y Louf, 2023, describen un enfoque así basado en [expresiones regulares](https://en.wikipedia.org/wiki/Regular_expression) y [gramáticas libres de contexto](https://en.wikipedia.org/wiki/Context-free_grammar)).
4. **Llamadas a herramientas**: define una herramienta cuyo esquema de entrada sea tu forma de salida y exige que el modelo la llame. Los argumentos devuelven como datos estructurados.

Sea cual sea el nivel, termina siempre con un paso de interpretación: decodifica en valores tipados, aplica las verificaciones semánticas y rechaza o repara los resultados inválidos. Esto es [Analiza, no valides](../analiza-no-valides/) aplicado a la salida del modelo: una vez que los datos cruzan la frontera, el resto de tu código maneja un tipo preciso y nunca ve texto crudo.

Los participantes son:

- **Esquema**: la única fuente de verdad, escrita en una biblioteca de esquemas o como JSON Schema, y versionada.
- **Llamada al modelo**: envía el prompt y, donde se soporta, el esquema para la decodificación restringida.
- **Intérprete**: convierte la respuesta en un valor tipado o en una lista de errores precisos.
- **Validador semántico**: verifica las reglas de negocio que abarcan varios campos.
- **Política de reparación**: ante una falla, reintenta devolviéndole los errores al modelo, recurre a una persona o rechaza.

## Estructura

```mermaid
flowchart LR
    S[Schema in code] --> JS[JSON Schema]
    JS --> C[Model call with response format]
    D[Document] --> C
    C --> R[Raw JSON]
    R --> P[Parse into typed value]
    S --> P
    P -- invalid --> RP{Repair policy}
    P -- valid --> V[Semantic checks]
    V -- fail --> RP
    V -- pass --> O[Typed result to downstream system]
    RP -- retry with errors --> C
    RP -- give up --> H[Manual review queue]
```

Un solo esquema produce el JSON Schema que se envía al modelo y también impulsa al intérprete, así que los dos no se pueden desincronizar. La respuesta se interpreta, y luego se verifica contra reglas que el esquema no puede expresar. Las fallas van a una política de reparación, que puede reintentar una vez con los errores específicos incluidos en el prompt, o enviar el documento a una persona.

## Ejemplo

Un extractor de facturas que usa Zod 4 para el esquema, la conversión a JSON Schema para la API del modelo y la validación de la respuesta. El cliente del modelo es una interfaz delgada para que el patrón no dependa de un proveedor.

```typescript
import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

const LineItem = z.object({
  description: z.string().min(1),
  quantity: z.number().positive(),
  unitPriceMinor: z.number().int().describe("Unit price in minor units, for example cents"),
  amountMinor: z.number().int(),
});

const Invoice = z.object({
  supplierName: z.string().min(1),
  invoiceNumber: z.string().min(1),
  issueDate: isoDate,
  dueDate: isoDate.nullable().describe("null if the invoice states no due date"),
  currency: z.enum(["EUR", "USD", "GBP", "CHF"]),
  lineItems: z.array(LineItem).min(1),
  totalMinor: z.number().int().describe("Grand total including tax, in minor units"),
  taxMinor: z.number().int(),
});
type Invoice = z.infer<typeof Invoice>;

interface StructuredModel {
  // Sends a JSON Schema as the required response format; returns the raw JSON text.
  generate(args: { system: string; user: string; schemaName: string; schema: object }): Promise<{ text: string; stopReason: "end" | "max_tokens" }>;
}

type ExtractionResult = { ok: true; invoice: Invoice } | { ok: false; errors: string[] };

function semanticErrors(inv: Invoice): string[] {
  const errors: string[] = [];
  const lineSum = inv.lineItems.reduce((sum, li) => sum + li.amountMinor, 0);
  if (lineSum + inv.taxMinor !== inv.totalMinor) {
    errors.push(`line items (${lineSum}) plus tax (${inv.taxMinor}) do not equal total (${inv.totalMinor})`);
  }
  inv.lineItems.forEach((li, i) => {
    if (Math.round(li.quantity * li.unitPriceMinor) !== li.amountMinor) errors.push(`lineItems[${i}]: quantity times unit price does not equal amount`);
  });
  if (inv.dueDate && inv.dueDate < inv.issueDate) errors.push("dueDate is before issueDate");
  return errors;
}

function parseInvoice(text: string): ExtractionResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["response is not valid JSON"] };
  }
  const parsed = Invoice.safeParse(json);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  }
  const errors = semanticErrors(parsed.data);
  return errors.length ? { ok: false, errors } : { ok: true, invoice: parsed.data };
}

const SYSTEM = `Extract the invoice into the provided schema.
Use amounts in minor units (cents). Use null for fields the document does not state.
Never guess an invoice number or a date that is not printed on the document.`;

export async function extractInvoice(model: StructuredModel, documentText: string, maxAttempts = 2): Promise<ExtractionResult> {
  const schema = z.toJSONSchema(Invoice);
  let user = `<document>\n${documentText}\n</document>`;
  let last: ExtractionResult = { ok: false, errors: ["not attempted"] };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await model.generate({ system: SYSTEM, user, schemaName: "invoice_v3", schema });
    if (response.stopReason === "max_tokens") {
      return { ok: false, errors: ["response truncated; split the document or raise the token limit"] };
    }
    last = parseInvoice(response.text);
    if (last.ok) return last;
    // Feed the specific problems back once, then give up.
    user += `\n\nYour previous extraction had these problems:\n- ${last.errors.join("\n- ")}\nRe-read the document and correct them.`;
  }
  return last;
}

// Usage
declare const model: StructuredModel;
declare function sendToManualReview(documentId: string, errors: string[]): Promise<void>;
declare function createPayable(invoice: Invoice): Promise<void>;

const documentId = "inv-2026-11-0457";
const result = await extractInvoice(model, "ACME Industrial GmbH\nInvoice 2026-1183\nDate: 2026-11-28 ...");
if (result.ok) await createPayable(result.invoice);
else await sendToManualReview(documentId, result.errors);
```

El esquema de Zod es el contrato: el mismo objeto genera el JSON Schema, valida la respuesta y proporciona el tipo de TypeScript. El dinero usa unidades menores enteras, lo que evita el redondeo de punto flotante y los formatos de cadena como `"1,250.00 EUR"`. Los valores ausentes son `null` explícitos en lugar de claves omitidas, lo que encaja con los modos restringidos estrictos que exigen cada propiedad. Las verificaciones semánticas atrapan lo que ningún esquema puede: totales que no cuadran. Y el truncamiento se detecta a partir de la razón de paro en lugar de descubrirse como un error de interpretación de JSON.

## Cuándo usarlo

- La salida del modelo alimenta código: una inserción en base de datos, una llamada a una API, una decisión de un flujo de trabajo, una interfaz de usuario que muestra campos.
- Extraes datos de documentos, correos, transcripciones o páginas web.
- Clasificas o calificas y necesitas la etiqueta y la confianza como campos separados y tipados.
- Un evaluador debe devolver veredictos legibles por máquina, como en [LLM como juez](../llm-como-juez/).
- Las acciones de un agente se describen con argumentos, el núcleo del [Uso de herramientas](../uso-de-herramientas/).

## Cuándo no usarlo

- La salida es prosa para que la lea una persona, como el borrador de un correo o una explicación. Forzarla a JSON agrega problemas de escape y ningún valor.
- Se requiere mucho razonamiento y el esquema lo exprimiría. Deja que el modelo razone primero, y luego produce la salida estructurada en un segundo paso o en un campo dedicado (ver [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/)).
- Una sola etiqueta es todo lo que necesitas y la API no ofrece soporte de esquemas. Una respuesta corta de enumeración validada contra una lista de permitidos es más simple.
- Como control de seguridad. Un esquema garantiza la forma, no la verdad ni la pertinencia; las políticas de contenido van en las [Barandillas](../barandillas/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina el raspado frágil de texto y la mayoría de los errores de formato | La decodificación restringida soporta solo un subconjunto de JSON Schema, que varía por proveedor |
| Un solo esquema sirve como prompt, restricción, intérprete y tipo | Los formatos estrictos pueden reducir la calidad en tareas con mucho razonamiento |
| Los resultados tipados se integran con el código y las pruebas normales | Una forma válida puede esconder contenido equivocado; las verificaciones semánticas siguen siendo necesarias |
| Las versiones del esquema hacen revisables los cambios en la salida | Los esquemas grandes o muy anidados cuestan tokens y pueden hacer más lentas las primeras respuestas |
| Los nulos explícitos y las enumeraciones reducen los valores inventados | Los reintentos de reparación agregan costo y latencia |

La tensión central está entre el control y la expresividad. Entre más estricto el esquema, más confiablemente puede el código consumir el resultado, y menos espacio tiene el modelo para expresar incertidumbre, explicar o manejar un caso que no anticipaste. Deja salidas de escape controladas: campos anulables para «no se indica», un valor de enumeración `unreadable` o un campo `notes` para los casos que no encajan, y un campo de confianza cuando el código posterior puede actuar con base en él. Luego valida todo y envía a una persona lo que falle.

## Notas de implementación

- **Define el esquema en código y genera lo demás.** Conserva una sola fuente de verdad y deriva de ella el JSON Schema para la API, el validador y los tipos.
- **Prefiere los nulos explícitos a los campos opcionales.** Los modos estrictos a menudo exigen que cada propiedad esté presente, y `null` obliga al modelo a decidir «no se indica» en lugar de quitar una clave en silencio.
- **Ordena los campos con cuidado.** Los modelos generan los campos en orden. Pon un campo `reasoning` antes de un campo `decision` si quieres que la decisión esté informada por el razonamiento.
- **Usa enumeraciones y unidades enteras.** Las enumeraciones evitan categorías inventadas, y las unidades menores enteras evitan los problemas de formato y redondeo.
- **Describe los campos.** El texto `description` del esquema es parte del prompt; úsalo para indicar unidades, formatos y reglas de casos límite.
- **Versiona el esquema.** Ponle nombre (`invoice_v3`), guarda la versión con cada resultado y trata los cambios como cambios de API. Los consumidores posteriores se benefician de los hábitos del [Lector tolerante](../lector-tolerante/).
- **Prueba con entradas difíciles.** Incluye documentos con campos faltantes, varias monedas, escaneos girados y texto adversarial que intenta cambiar el formato de la salida.

## Usos conocidos

- La funcionalidad Structured Outputs de OpenAI acepta un JSON Schema y garantiza respuestas que lo cumplen en el modo estricto.
- La API de Claude de Anthropic ofrece salidas estructuradas con JSON Schema, y uso de herramientas con esquemas de entrada.
- Las bibliotecas de código abierto como Outlines implementan la generación restringida para modelos alojados localmente.
- Bibliotecas como Instructor (Python) y el Vercel AI SDK (TypeScript) envuelven las llamadas al modelo con interpretación y validación basadas en esquemas.
- Los servidores de inferencia como llama.cpp soportan el muestreo restringido por una gramática.

## Patrones relacionados

- [Uso de herramientas](../uso-de-herramientas/): los argumentos de las herramientas son salida estructurada dirigida a una acción en lugar de a un registro de datos.
- [Barandillas](../barandillas/): la salida estructurada garantiza la forma; las barandillas verifican el contenido y la política.
- [Analiza, no valides](../analiza-no-valides/): el principio detrás de convertir el texto crudo del modelo en un tipo preciso en la frontera.
- [Prompting con pocos ejemplos](../prompting-con-pocos-ejemplos/): los ejemplos fomentan un formato cuando la API no puede hacerlo cumplir.
- [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/): pon el razonamiento antes de la respuesta, en un campo aparte o en un paso aparte.
- [Lector tolerante](../lector-tolerante/): ayuda a los consumidores a lidiar con la evolución del esquema.
- [Validación de entradas](../validación-de-entradas/): la salida del modelo es una entrada no confiable para el siguiente componente y merece el mismo trato.
- [Diseño por contrato](../diseño-por-contrato/): el esquema y las verificaciones semánticas forman la poscondición de la llamada al modelo.

## Referencias y lecturas adicionales

- Especificación y documentación de JSON Schema. <https://json-schema.org/>
- Tim Bray (editor), «The JavaScript Object Notation (JSON) Data Interchange Format», RFC 8259, IETF, 2017. <https://www.rfc-editor.org/rfc/rfc8259>
- OpenAI, «Structured Outputs», documentación de la API. <https://platform.openai.com/docs/guides/structured-outputs>
- OpenAI, «Introducing Structured Outputs in the API», 2024. <https://openai.com/index/introducing-structured-outputs-in-the-api/>
- Anthropic, «Structured outputs», documentación de Claude. <https://platform.claude.com/docs/en/build-with-claude/structured-outputs>
- Brandon T. Willard y Rémi Louf, «Efficient Guided Generation for Large Language Models», 2023. <https://arxiv.org/abs/2307.09702>
- Zhi Rui Tam y otros, «Let Me Speak Freely? A Study on the Impact of Format Restrictions on Performance of Large Language Models», 2024. <https://arxiv.org/abs/2408.02442>
- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Documentación de Zod. <https://zod.dev/>
