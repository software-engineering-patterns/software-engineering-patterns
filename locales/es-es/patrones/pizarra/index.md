---
title: Pizarra
slug: pizarra
category: architecture
kind: pattern
summary: Deja que varios componentes especialistas independientes cooperen en un problema sin una solución determinista conocida, leyendo y refinando resultados parciales en un almacén de datos compartido, bajo la dirección de un componente de control.
aliases:
  - Sistema de pizarra
  - Arquitectura de pizarra
  - Blackboard
  - Blackboard system
  - Blackboard architecture
tags:
  - architecture-style
  - artificial-intelligence
  - problem-solving
  - shared-data
related:
  - mediador
  - observador
  - motor-de-reglas
  - tuberías-y-filtros
  - base-de-datos-compartida
  - estrategia
  - arquitectura-dirigida-por-eventos
  - canal-de-publicación-suscripción
---
# Pizarra

## Resumen

El patrón Pizarra resuelve problemas que no tienen un algoritmo fijo dejando que un grupo de especialistas independientes (fuentes de conocimiento) trabajen sobre una estructura de datos compartida (la pizarra). Cada especialista observa la pizarra, aporta una solución parcial cuando puede y construye sobre lo que otros han publicado. Un componente de control decide qué especialista actúa después. La solución surge paso a paso, de forma oportunista, a partir de muchas contribuciones parciales.

## También conocido como

[Sistema de pizarra](https://en.wikipedia.org/wiki/Blackboard_system), arquitectura de pizarra.

## Intención

Combinar el conocimiento de varios componentes independientes y especializados para construir una solución aproximada o del mejor esfuerzo a un problema cuya estrategia de solución no se conoce de antemano, donde el orden de los pasos de procesamiento depende de los datos y de los resultados intermedios.

## Problema

Un equipo de cuentas por pagar recibe 40 000 facturas escaneadas de proveedores al mes. El reconocimiento óptico de caracteres (OCR) convierte cada escaneo en texto con posiciones, pero los diseños varían muchísimo: miles de proveedores, docenas de idiomas, notas escritas a mano, sellos sobre los totales, páginas giradas.

El primer intento del equipo fue una canalización fija: encontrar al proveedor, luego el número de factura, luego la fecha, luego las partidas, luego el total. Falla todo el tiempo porque el orden correcto depende del documento. A veces el nombre del proveedor es ilegible, pero el número de cuenta bancaria identifica al proveedor de forma única, y saber quién es el proveedor te dice dónde pone su plantilla el número de factura. A veces el total está borroso, pero sumar las partidas lo recupera, y el total recuperado confirma entonces cuál de dos órdenes de compra candidatas coincide. A veces dos extractores no están de acuerdo sobre la fecha, y solo la coincidencia con la orden de compra (OC) lo resuelve.

Ningún algoritmo por sí solo sabe leer todas las facturas. Hay, sin embargo, muchas piezas de experiencia parcial, cada una fiable en su nicho: un buscador de cuentas bancarias, un localizador de plantillas, un analizador de fechas, un lector de tablas de partidas, un verificador aritmético, un buscador de órdenes de compra. El problema es cómo dejarlos cooperar cuando nadie puede decir de antemano cuál debería ir primero, y cuando la salida de cada uno puede desbloquear o contradecir la de otro.

## Contexto y fuerzas

- **No existe una estrategia de solución determinista.** El orden de los pasos depende de lo que los datos revelan en el camino.
- **La experiencia es diversa y parcial.** Cada especialista sabe un poco; ninguno sabe lo suficiente por sí solo.
- **Los resultados intermedios son inciertos.** Las hipótesis tienen niveles de confianza y pueden revisarse o contradecirse.
- **Los especialistas deberían ser independientes.** Quieres agregar un extractor nuevo el próximo mes sin editar los demás.
- **El cómputo es limitado.** No puedes ejecutar cada especialista sobre cada hipótesis para siempre; necesitas enfocar el esfuerzo donde rinde.
- **«Suficientemente bueno» es aceptable.** Quieres la mejor respuesta disponible dentro de un presupuesto, más una señal de cuándo debe revisar una persona.

## Solución

Separa el sistema de resolución de problemas en tres tipos de componentes, como se describen en *Pattern-Oriented Software Architecture* (POSA1) y en la revisión de H. Penny Nii sobre los sistemas de pizarra:

- **Pizarra**: un almacén de datos central y estructurado que contiene el estado actual de la solución: la entrada en bruto, las hipótesis en varios niveles de abstracción (para una factura: tokens de texto, campos, partidas, un proveedor identificado, un documento conciliado) y sus valores de confianza. Es la única forma en que se comunican los componentes.
- **Fuentes de conocimiento**: especialistas independientes. Cada una tiene una parte de condición (¿cuándo puedo contribuir, dado lo que hay en la pizarra?) y una parte de acción (leer algunas entradas, publicar hipótesis nuevas o revisadas). Las fuentes de conocimiento nunca se llaman entre sí y no saben qué otras existen.
- **Componente de control**: ejecuta el ciclo. Observa la pizarra, encuentra las fuentes de conocimiento cuyas condiciones se cumplen en ese momento, elige cuál ejecutar después según una estrategia (mayor ganancia esperada, la más barata primero, enfocarse en el campo más débil) y decide cuándo detenerse: una solución con suficiente confianza, ninguna fuente de conocimiento aplicable o un presupuesto agotado.

La idea clave es el **razonamiento oportunista**: el siguiente paso se elige en tiempo de ejecución, según el estado actual, en lugar de estar fijo en el código. La arquitectura se originó en el sistema de comprensión del habla Hearsay-II de Carnegie Mellon University en los setenta, donde las fuentes de conocimiento de acústica, fonemas, sílabas, palabras y gramática cooperaban sobre una estructura compartida de hipótesis.

En qué difiere de patrones similares:

- En [Tuberías y filtros](../tuberías-y-filtros/), el orden de los pasos es fijo y los datos fluyen en un solo sentido. En una pizarra, el orden surge de los datos.
- Un [Mediador](../mediador/) enruta las interacciones entre colegas que conocen sus propias metas. El componente de control de una pizarra programa especialistas que solo conocen el estado compartido.
- Con un [Observador](../observador/) o un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/), cada suscriptor reacciona a cada evento relevante. En una pizarra, el componente de control elige cuál de los especialistas aplicables se ejecuta en realidad, y eso es lo que mantiene enfocada la búsqueda.
- Un [Motor de reglas](../motor-de-reglas/) es un pariente cercano: sus reglas se parecen a fuentes de conocimiento de grano fino y su agenda se parece al componente de control. Las fuentes de conocimiento de una pizarra suelen ser de grano más grueso, programas arbitrarios (un modelo de machine learning, una consulta a una base de datos), y la pizarra contiene hipótesis estructuradas en varios niveles.
- Una [Base de datos compartida](../base-de-datos-compartida/) es un almacenamiento compartido entre aplicaciones para la integración, sin ciclo de control y sin noción de hipótesis.

## Estructura

```mermaid
flowchart TB
    C[Control component<br/>select, run, stop] -->|activates| KS1
    C -->|activates| KS2
    C -->|activates| KS3
    C -->|activates| KS4
    C -. inspects .-> BB
    subgraph KSs [Knowledge sources]
      KS1[Bank account matcher]
      KS2[Template locator]
      KS3[Line item reader]
      KS4[Total reconciler]
    end
    KS1 <-->|read / post hypotheses| BB[(Blackboard<br/>tokens, fields,<br/>line items, supplier)]
    KS2 <--> BB
    KS3 <--> BB
    KS4 <--> BB
```

El componente de control inspecciona la pizarra una y otra vez, le pregunta a cada fuente de conocimiento si puede contribuir, ordena a las candidatas y ejecuta la mejor. Esa fuente de conocimiento lee las entradas que necesita y publica hipótesis nuevas, lo que puede volver aplicables a otras fuentes de conocimiento. El ciclo termina cuando la solución es suficientemente buena o cuando no se puede hacer nada más. Las fuentes de conocimiento solo tocan la pizarra; toda la coordinación pasa por el componente de control.

## Ejemplo

Esta versión en TypeScript lee facturas de proveedores. La pizarra contiene hipótesis de campos con valores de confianza; las fuentes de conocimiento declaran cuándo son aplicables y qué publican; el controlador ejecuta la más prometedora hasta que la factura queda resuelta o se agota el presupuesto.

```typescript
type FieldName = "supplierId" | "invoiceNumber" | "invoiceDate" | "total" | "poNumber";

interface Hypothesis<T = string | number> {
  value: T;
  confidence: number; // 0..1
  source: string;
}

export class InvoiceBlackboard {
  readonly fields = new Map<FieldName, Hypothesis>();
  lineItems: { description: string; amountCents: number }[] | undefined;
  private version = 0;

  constructor(readonly ocrText: string) {}

  get revision(): number { return this.version; }

  /** Post a hypothesis; keep it only if it beats what is already there. */
  post(field: FieldName, hypothesis: Hypothesis): boolean {
    const current = this.fields.get(field);
    if (current && current.confidence >= hypothesis.confidence) return false;
    this.fields.set(field, hypothesis);
    this.version++;
    return true;
  }

  setLineItems(items: { description: string; amountCents: number }[]): void {
    this.lineItems = items;
    this.version++;
  }

  confidenceOf(field: FieldName): number {
    return this.fields.get(field)?.confidence ?? 0;
  }
}

export interface KnowledgeSource {
  readonly name: string;
  /** Can I add something now? Return an estimated benefit (0 = not applicable). */
  canContribute(bb: InvoiceBlackboard): number;
  contribute(bb: InvoiceBlackboard): Promise<void>;
}

const REQUIRED: FieldName[] = ["supplierId", "invoiceNumber", "invoiceDate", "total"];

export class InvoiceController {
  constructor(private readonly sources: KnowledgeSource[], private readonly maxSteps = 25) {}

  async solve(bb: InvoiceBlackboard): Promise<{ resolved: boolean; steps: string[] }> {
    const steps: string[] = [];
    const lastRunAt = new Map<string, number>(); // revision at which each source last ran

    for (let i = 0; i < this.maxSteps; i++) {
      if (REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9)) return { resolved: true, steps };

      // Skip sources that already ran against the current state: they would add nothing new.
      const candidates = this.sources
        .filter((ks) => lastRunAt.get(ks.name) !== bb.revision)
        .map((ks) => ({ ks, benefit: ks.canContribute(bb) }))
        .filter((c) => c.benefit > 0)
        .sort((a, b) => b.benefit - a.benefit);

      const next = candidates[0];
      if (!next) break; // nothing applicable: stop and hand over to a human
      lastRunAt.set(next.ks.name, bb.revision);
      await next.ks.contribute(bb);
      steps.push(next.ks.name);
    }
    return { resolved: REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9), steps };
  }
}
```

Cuatro fuentes de conocimiento, cada una sabe una cosa. Ninguna llama a otra; cada una solo lee y publica.

```typescript
interface SupplierDirectory {
  byIban(iban: string): Promise<{ id: string; invoiceNumberPattern: RegExp } | undefined>;
}
interface PurchaseOrders {
  openOrdersFor(supplierId: string): Promise<{ poNumber: string; totalCents: number }[]>;
}

const bankAccountMatcher = (directory: SupplierDirectory): KnowledgeSource => ({
  name: "bank-account-matcher",
  canContribute: (bb) => (bb.confidenceOf("supplierId") < 0.9 && /IBAN/i.test(bb.ocrText) ? 0.8 : 0),
  async contribute(bb) {
    const iban = bb.ocrText.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");
    const supplier = iban ? await directory.byIban(iban) : undefined;
    if (supplier) bb.post("supplierId", { value: supplier.id, confidence: 0.97, source: this.name });
  },
});

const templateLocator = (directory: SupplierDirectory, ibanOf: (text: string) => string | undefined): KnowledgeSource => ({
  name: "template-locator",
  // Only useful once we know the supplier: its template says where the invoice number is.
  canContribute: (bb) => (bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("invoiceNumber") < 0.9 ? 0.7 : 0),
  async contribute(bb) {
    const iban = ibanOf(bb.ocrText);
    const supplier = iban ? await directory.byIban(iban) : undefined;
    const match = supplier ? bb.ocrText.match(supplier.invoiceNumberPattern) : null;
    if (match?.[0]) bb.post("invoiceNumber", { value: match[0], confidence: 0.95, source: this.name });
  },
});

const genericDateParser: KnowledgeSource = {
  name: "generic-date-parser",
  canContribute: (bb) => (bb.confidenceOf("invoiceDate") < 0.6 ? 0.4 : 0),
  async contribute(bb) {
    const iso = bb.ocrText.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    if (iso) bb.post("invoiceDate", { value: iso[0], confidence: 0.92, source: this.name });
  },
};

const totalReconciler = (orders: PurchaseOrders): KnowledgeSource => ({
  name: "total-reconciler",
  // Recover or confirm the total from line items, then use it to pick the matching PO.
  canContribute: (bb) =>
    bb.lineItems && bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("total") < 0.9 ? 0.9 : 0,
  async contribute(bb) {
    const sum = bb.lineItems!.reduce((s, li) => s + li.amountCents, 0);
    const candidates = await orders.openOrdersFor(String(bb.fields.get("supplierId")!.value));
    const po = candidates.find((c) => c.totalCents === sum);
    bb.post("total", { value: sum, confidence: po ? 0.98 : 0.75, source: this.name });
    if (po) bb.post("poNumber", { value: po.poNumber, confidence: 0.98, source: this.name });
  },
});
```

Cableado y uso. Un lector de partidas (que no se muestra) publicaría `lineItems` de la misma forma.

```typescript
declare const directory: SupplierDirectory;
declare const purchaseOrders: PurchaseOrders;
declare const lineItemReader: KnowledgeSource;
declare function ocr(scanPath: string): Promise<string>;

const ibanOf = (text: string) =>
  text.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");

const controller = new InvoiceController([
  bankAccountMatcher(directory),
  templateLocator(directory, ibanOf),
  genericDateParser,
  lineItemReader,
  totalReconciler(purchaseOrders),
]);

const board = new InvoiceBlackboard(await ocr("/scans/2026-12/inv-88213.pdf"));
const { resolved, steps } = await controller.solve(board);

console.log(steps.join(" -> "));
if (resolved) console.log("auto-posted:", Object.fromEntries(board.fields));
else console.log("sent to review queue with partial fields:", Object.fromEntries(board.fields));
```

El orden de ejecución no está escrito en ningún sitio. En una factura, el buscador de cuentas bancarias se ejecuta primero, lo que habilita el localizador de plantillas; en otra, las partidas llegan primero y el conciliador recupera el total y además encuentra la orden de compra. Agregar un especialista nuevo, digamos un buscador de números de IVA, significa escribir un objeto y agregarlo a la lista.

## Cuándo usarlo

- Ningún algoritmo conocido resuelve el problema directamente, y la mejor secuencia de pasos depende de los resultados intermedios.
- Varios componentes especializados y desarrollados de forma independiente (heurísticas, modelos, búsquedas) aportan cada uno conocimiento parcial.
- Los resultados intermedios son inciertos y pueden refinarse, combinarse o revertirse.
- Una respuesta aproximada con un nivel de confianza es aceptable, y necesitas decidir cuándo pasarle el caso a una persona.
- Esperas seguir agregando o reemplazando especialistas, posiblemente construidos por equipos distintos o con tecnologías distintas.
- Ejemplos: interpretación de señales, fusión de sensores, comprensión de documentos, diagnóstico, planificación y sistemas de IA multiagente que comparten una memoria de trabajo.

## Cuándo no usarlo

- Existe un algoritmo determinista. Escríbelo; será más rápido, más simple y más fácil de verificar.
- Los pasos siempre se ejecutan en el mismo orden. Usa [Tuberías y filtros](../tuberías-y-filtros/).
- Solo necesitas que los componentes reaccionen a eventos de forma independiente, sin programación central; usa una [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/).
- Los resultados deben ser exactamente reproducibles y auditables paso a paso, y no puedes tolerar un flujo de control que dependa de los datos.
- El conocimiento es un conjunto plano de reglas de condición y acción sobre hechos; un [Motor de reglas](../motor-de-reglas/) te da eso con menos código propio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Maneja problemas sin una estrategia de solución fija | Es difícil de probar: el orden de ejecución varía con los datos |
| Las fuentes de conocimiento son independientes y fáciles de agregar | La estrategia de control es difícil de diseñar y ajustar |
| Admite hipótesis parciales, inciertas y en competencia | Garantías débiles: puede detenerse sin una buena solución |
| Distintos especialistas pueden usar técnicas distintas | El almacén de datos central se vuelve un punto de contención con concurrencia |
| Produce una traza de cómo se llegó a un resultado | El esquema de la pizarra acopla a cada fuente de conocimiento con ella |
| Permite detenerse de forma ordenada con algo «suficientemente bueno» | A menudo es más lento que un algoritmo dedicado para el mismo problema |

La tensión central está entre la flexibilidad y la previsibilidad. El control oportunista es lo que permite que el sistema resuelva problemas que nadie podría guionizar de antemano, y también es lo que hace que el comportamiento sea difícil de predecir, probar y explicar. Recuperas algo de previsibilidad con una estrategia de control deliberada, un presupuesto de pasos y una traza completa de qué fuente de conocimiento publicó qué. Si te descubres escribiendo una estrategia de control que siempre elige el mismo orden, tienes una canalización disfrazada.

## Notas de implementación

- **Diseña con cuidado el esquema de la pizarra.** Es el contrato compartido. Organízalo en niveles de abstracción (entrada en bruto, características, campos, solución) e incluye la confianza y la procedencia en cada entrada.
- **Haz que las fuentes de conocimiento solo lean y publiquen.** Nada de estado oculto entre activaciones, nada de llamadas entre ellas. Eso las mantiene fáciles de probar: prepara una pizarra, ejecuta una fuente y verifica lo que publicó.
- **Mantén explícita e intercambiable la estrategia de control.** Ordenar por beneficio estimado, por coste o por el campo más débil son objetos [Estrategia](../estrategia/) distintos; experimenta con ellos.
- **Evita los bucles infinitos.** Lleva registro de qué fuentes se ejecutaron contra qué revisión, como hace el ejemplo, o una fuente que no publica nada será elegida para siempre.
- **Pon un presupuesto y detente.** Limita los pasos o el tiempo, y define qué significa «suficientemente bueno» para cada campo.
- **Maneja la concurrencia de forma deliberada.** Ejecutar fuentes de conocimiento en paralelo necesita entradas versionadas o verificaciones optimistas para que dos fuentes no sobrescriban a ciegas el trabajo de la otra.
- **Registra todo.** La secuencia de activaciones y publicaciones es la explicación de un resultado, y la herramienta de depuración más útil que tendrás.

## Usos conocidos

- Hearsay-II, el sistema de comprensión del habla desarrollado en Carnegie Mellon University en los setenta, introdujo la arquitectura.
- HASP/SIAP, descrito por Nii, interpretaba señales de sonar para rastrear embarcaciones oceánicas usando una pizarra de hipótesis.
- BB1 y frameworks similares generalizaron el control de pizarra para la planificación y otras tareas de IA.
- POSA1 presenta un sistema de reconocimiento de voz como su ejemplo desarrollado del patrón.
- Los espacios de tuplas como Linda y JavaSpaces aplican un modelo relacionado de coordinación por memoria compartida, sin el componente de control central.

## Patrones relacionados

- [Tuberías y filtros](../tuberías-y-filtros/): la alternativa de orden fijo para problemas cuya secuencia de procesamiento se conoce.
- [Mediador](../mediador/): centraliza la interacción entre componentes, pero enruta llamadas en lugar de programar especialistas sobre un estado compartido.
- [Observador](../observador/): las fuentes de conocimiento a menudo observan la pizarra de esta forma, pero el componente de control decide qué reacción se ejecuta en realidad.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): reacción desacoplada a eventos, sin programación central ni hipótesis compartidas.
- [Motor de reglas](../motor-de-reglas/): reglas de condición y acción de grano fino con una agenda; una forma especializada de la misma idea.
- [Estrategia](../estrategia/): una forma limpia de hacer intercambiable la política de selección del componente de control.
- [Base de datos compartida](../base-de-datos-compartida/): almacenamiento compartido para la integración, sin el ciclo de control.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): los componentes reaccionan de forma independiente a los eventos, sin un programador central.

## Referencias y lecturas adicionales

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El patrón «Blackboard». <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Lee D. Erman, Frederick Hayes-Roth, Victor R. Lesser y D. Raj Reddy, «The Hearsay-II Speech-Understanding System: Integrating Knowledge to Resolve Uncertainty», *ACM Computing Surveys* 12(2), 1980. <https://doi.org/10.1145/356810.356816>
- H. Penny Nii, «Blackboard Systems, Part One: The Blackboard Model of Problem Solving and the Evolution of Blackboard Architectures», *AI Magazine* 7(2), 1986.
- Robert Engelmore y Tony Morgan (editores), *Blackboard Systems*, Addison-Wesley, 1988.
- David Garlan y Mary Shaw, «An Introduction to Software Architecture», informe técnico de Carnegie Mellon University CMU-CS-94-166, 1994. Trata los repositorios y las pizarras como un estilo arquitectónico. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Wikipedia, «Blackboard (design pattern)». <https://en.wikipedia.org/wiki/Blackboard_(design_pattern)>
- Wikipedia, «Blackboard system». <https://en.wikipedia.org/wiki/Blackboard_system>
