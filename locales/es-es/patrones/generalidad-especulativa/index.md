---
title: Generalidad especulativa
slug: generalidad-especulativa
category: code-smells
kind: code-smell
summary: Ganchos, abstracciones, parámetros y puntos de extensión añadidos para necesidades que podrían surgir algún día, que hacen más difícil leer y cambiar el código de hoy.
aliases:
  - Speculative Generality
tags:
  - refactoring
  - simplicity
  - yagni
  - dispensables
related:
  - no-vas-a-necesitarlo
  - elemento-perezoso
  - código-muerto
  - colapsar-jerarquía
  - integrar-función
  - cambiar-declaración-de-función
  - efecto-de-plataforma-interna
  - regla-de-tres
---
# Generalidad especulativa

## Resumen

La generalidad especulativa es flexibilidad construida para un futuro que no ha llegado: una clase abstracta con una sola implementación, un registro de plugins con un solo plugin, un objeto de opciones cuyas opciones nadie pasa, un parámetro de tipo que siempre es el mismo tipo. Martin Fowler y Kent Beck le pusieron nombre al olor en *Refactoring* (1999), y lo reconocían por la frase «Oh, I think we'll need the ability to do this kind of thing someday» («Ah, creo que algún día vamos a necesitar la capacidad de hacer este tipo de cosas»). La generalidad tiene un coste real hoy y solo un beneficio hipotético, así que la cura habitual es quitarla y añadir flexibilidad después, cuando una necesidad concreta te diga qué forma debe tener.

## Síntomas

- Una interfaz o una clase abstracta con exactamente una implementación, y sin ningún doble de prueba ni segunda implementación a la vista.
- Fábricas, registros y búsquedas de estrategias que siempre resuelven al mismo objeto.
- Parámetros, opciones o claves de configuración que cada llamador pasa con el mismo valor, o que nunca pasa.
- Parámetros de tipo (`Exporter<TRecord, TOutput>`) que se instancian con exactamente un conjunto de tipos.
- Métodos «gancho» (`beforeSave`, `afterExport`) cuya implementación predeterminada no hace nada y que ninguna subclase sobrescribe.
- Funciones o ramas que solo llaman las pruebas unitarias. Fowler destaca este caso: cuando los únicos usuarios de un fragmento de código son sus casos de prueba, borra las pruebas y el código juntos.
- Nombres como `GenericHandler`, `BaseManager`, `AbstractProcessorFactory` para cosas que gestionan, administran o procesan una sola cosa concreta.

## Por qué perjudica

**Hace difícil ver el caso simple.** Quienes leen tienen que atravesar capas de abstracción para descubrir que, en la práctica, hay un solo camino. El comportamiento real se esconde detrás de la maquinaria pensada para admitir un comportamiento que no existe.

**Lo pagas en cada cambio.** Cada opción sin usar es una rama que mantener correcta. Cada punto de extensión es una interfaz que mantener estable. Cuando los requisitos cambian en una dirección que nadie predijo, que es casi siempre, la estructura especulativa se tiene que rodear o derribar antes de poder hacer el cambio real.

**Adivina el futuro, y normalmente adivina mal.** El eje de cambio para el que te preparaste (formatos de exportación nuevos, por ejemplo) rara vez es el que llega (un regulador quiere otro formato de fecha y un escapado correcto). El principio [No vas a necesitarlo](../no-vas-a-necesitarlo/) de Extreme Programming es una respuesta exactamente a esto: el ensayo de Fowler sobre [YAGNI](https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it) enumera el coste de construir la funcionalidad, el coste del retraso de las funcionalidades que importan ahora y el coste de cargar el código, y señala que incluso una suposición correcta a menudo es más barata de construir después.

**Engaña sobre el dominio.** Un registro de exportadores les dice a las personas nuevas que el sistema admite muchos formatos. Tarde o temprano alguien lo va a creer y va a construir sobre un camino que nadie ha ejercitado.

**Puede crecer hasta convertirse en una plataforma.** Llevada lo bastante lejos, la configurabilidad especulativa se convierte en el [Efecto de plataforma interna](../efecto-de-plataforma-interna/): una copia casera, y peor, del lenguaje o del framework que ya tienes.

## Causas

- **Buenas intenciones y formación en diseño.** Los desarrolladores a quienes se les enseñó a «programar contra interfaces» o a «diseñar para la extensión» aplican esas reglas antes de que exista un segundo caso.
- **Miedo al cambio.** Si cambiar el código es caro (sin pruebas, despliegues lentos, un proceso de revisión que castiga la rotación), la gente intenta construir de antemano cada cambio futuro. Las buenas pruebas y la entrega rápida reducen la tentación.
- **Requisitos difusos.** «Podríamos admitir otros formatos» en una reunión de planificación se convierte en una abstracción, aunque nadie programe nunca el segundo formato.
- **Envidia de framework.** El código de la aplicación imita la extensibilidad de las bibliotecas que usa, aunque una aplicación tiene un solo conjunto conocido de llamadores.
- **Planes abandonados.** La segunda implementación sí se planificó, después se canceló; el andamiaje se quedó.

## Ejemplo

Una plataforma de pagos exporta las liquidaciones diarias como un archivo CSV para el equipo de finanzas. El autor original esperaba más formatos y más tipos de registros, así que construyó un pequeño framework.

```typescript
interface Settlement {
  id: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  settledAt: Date;
}

interface ExportOptions {
  delimiter?: string;
  encoding?: "utf-8" | "utf-16le"; // never read
  compression?: "none" | "gzip";   // never read
  includeHeader?: boolean;
  dateFormatter?: (date: Date) => string;
}

interface Exporter<TRecord, TOutput> {
  readonly format: string;
  export(records: readonly TRecord[], options: ExportOptions): TOutput;
}

abstract class AbstractExporter<TRecord, TOutput> implements Exporter<TRecord, TOutput> {
  abstract readonly format: string;

  protected beforeExport(records: readonly TRecord[]): readonly TRecord[] {
    return records;
  }

  protected afterExport(output: TOutput): TOutput {
    return output;
  }

  export(records: readonly TRecord[], options: ExportOptions): TOutput {
    return this.afterExport(this.doExport(this.beforeExport(records), options));
  }

  protected abstract doExport(records: readonly TRecord[], options: ExportOptions): TOutput;
}

class SettlementCsvExporter extends AbstractExporter<Settlement, string> {
  readonly format = "csv";

  protected doExport(records: readonly Settlement[], options: ExportOptions): string {
    const delimiter = options.delimiter ?? ",";
    const formatDate = options.dateFormatter ?? ((date: Date) => date.toISOString());
    const header = ["id", "merchant_id", "amount", "currency", "settled_at"].join(delimiter);
    const rows = records.map((s) =>
      [s.id, s.merchantId, (s.amountCents / 100).toFixed(2), s.currency, formatDate(s.settledAt)].join(delimiter),
    );
    return ((options.includeHeader ?? true) ? [header, ...rows] : rows).join("\n");
  }
}

class ExporterRegistry {
  private readonly exporters = new Map<string, Exporter<unknown, unknown>>();

  register(exporter: Exporter<unknown, unknown>): void {
    this.exporters.set(exporter.format, exporter);
  }

  get<TRecord, TOutput>(format: string): Exporter<TRecord, TOutput> {
    const exporter = this.exporters.get(format);
    if (!exporter) throw new Error(`No exporter for format "${format}"`);
    return exporter as Exporter<TRecord, TOutput>;
  }
}

// The only call site in the codebase:
const registry = new ExporterRegistry();
registry.register(new SettlementCsvExporter());
declare const settlements: Settlement[];
const csv = registry.get<Settlement, string>("csv").export(settlements, { encoding: "utf-8", compression: "none" });
```

Dos años después, todavía hay un solo formato y un solo tipo de registro. Los ganchos nunca se sobrescriben, `encoding` y `compression` se pasan pero se ignoran, y el registro necesita un cast sin verificar para siquiera funcionar. Mientras tanto, la única funcionalidad que el equipo de finanzas sí necesitaba, poner entre comillas los campos que contienen comas, falta, porque nadie podía ver el camino simple con suficiente claridad para notarlo.

Quitar la especulación con [Colapsar jerarquía](../colapsar-jerarquía/), [Integrar clase](../integrar-clase/) y [Cambiar declaración de función](../cambiar-declaración-de-función/) deja una función que hace exactamente el trabajo, más la regla de escapado del [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180):

```typescript
const CSV_HEADER = ["id", "merchant_id", "amount", "currency", "settled_at"];

const escapeCsvField = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

export function settlementsToCsv(settlements: readonly Settlement[]): string {
  const rows = settlements.map((s) => [
    s.id,
    s.merchantId,
    (s.amountCents / 100).toFixed(2),
    s.currency,
    s.settledAt.toISOString(),
  ]);
  return [CSV_HEADER, ...rows]
    .map((fields) => fields.map(escapeCsvField).join(","))
    .join("\r\n");
}
```

El llamador ahora dice lo que hace:

```typescript
interface SettlementStore {
  listSettledOn(day: string): Promise<Settlement[]>;
}

interface ReportBucket {
  put(key: string, body: string): Promise<void>;
}

export async function publishDailySettlementReport(
  store: SettlementStore,
  bucket: ReportBucket,
  day: string,
): Promise<void> {
  const settlements = await store.listSettledOn(day);
  await bucket.put(`settlements/${day}.csv`, settlementsToCsv(settlements));
}
```

Si el próximo trimestre se pide una exportación a JSON, vas a escribir `settlementsToJson` junto a ella. Si llega un tercer formato, la [Regla de tres](../regla-de-tres/) sugiere que ese es el momento de buscar una abstracción compartida, y para entonces vas a saber qué es lo que de verdad varía.

## Refactorizaciones que ayudan

- [Colapsar jerarquía](../colapsar-jerarquía/): fusiona una clase abstracta con su única subclase.
- [Integrar función](../integrar-función/) e [Integrar clase](../integrar-clase/): quita las delegaciones, los envoltorios y los registros que siempre resuelven a un solo destino.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): quita los parámetros y las opciones sin usar, y elimina los parámetros de tipo que nunca varían.
- [Eliminar código muerto](../eliminar-código-muerto/): borra los ganchos que nadie sobrescribe y las funciones que solo llaman las pruebas, junto con esas pruebas.
- [Introducir caso especial](../introducir-caso-especial/) *no* es la corrección aquí, aunque a veces se confunde con una; gestiona una variación real y recurrente, que es lo opuesto de una especulativa.

## Cuándo usarlo

Tolerar algo de generalidad es una elección razonable cuando:

- Estás construyendo una biblioteca, un framework o una API pública cuyos llamadores no puedes ver ni cambiar. Ahí, los puntos de extensión sirven a usuarios reales y desconocidos, y quitarlos después es un cambio incompatible.
- Una segunda implementación está programada y financiada, no solo imaginada, por ejemplo una migración de un proveedor de pagos a otro que ya está en curso.
- La abstracción es una costura de pruebas que usas hoy, como una interfaz para un reloj o un servicio externo para que las pruebas puedan proporcionar un falso.
- La generalidad es gratis: un tipo de la biblioteca estándar o una característica del lenguaje que no cuesta nada leer, a diferencia de un framework hecho a mano.
- Cambiar el código después es de verdad caro y está fuera de tu control, como el firmware que se envía en dispositivos o un esquema de base de datos compartido por varias organizaciones.

## Cuándo no usarlo

Quita la generalidad en lugar de tolerarla cuando:

- Es código de aplicación con un solo conjunto conocido de llamadores, y todos ellos los puedes cambiar.
- Los únicos usuarios de una abstracción, un parámetro o una rama son sus propias pruebas.
- Estorba un cambio que necesitas hacer ahora, o esconde una funcionalidad que falta (como con el escapado del CSV de arriba).
- Quienes leen preguntan una y otra vez «¿qué más usa esto?» y la respuesta es nada.
- La extensibilidad necesita casts, `unknown` o `any` para pasar la verificación de tipos, una señal de que modela una variación que no existe.

## Patrones relacionados

- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el principio que viola este olor; su página cubre la economía de posponer funcionalidades.
- [Elemento perezoso](../elemento-perezoso/): el olor más amplio de los elementos que hacen demasiado poco. La generalidad especulativa es pereza con una causa específica, una necesidad futura imaginada.
- [Código muerto](../código-muerto/): el código especulativo que nunca se ejecuta ya cruzó la línea hacia el código muerto.
- [Regla de tres](../regla-de-tres/): un disparador práctico de cuándo generalizar: espera el tercer caso concreto.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): la configurabilidad especulativa llevada al extremo.
- [Chapado en oro](../chapado-en-oro/): el primo a nivel de proyecto, añadir funcionalidades que nadie pidió en lugar de flexibilidad que nadie usa.
- [Mantenlo simple](../mantenlo-simple/): el principio general detrás de quitar la estructura innecesaria.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Yagni», martinfowler.com, 2015. <https://martinfowler.com/bliki/Yagni.html>
- Kent Beck con Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004.
- Sandi Metz, «The Wrong Abstraction», 2016. <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Martin Fowler, «Collapse Hierarchy», catálogo de Refactoring. <https://refactoring.com/catalog/collapseHierarchy.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Argumenta a favor de evolucionar hacia los patrones conforme aparecen las necesidades en lugar de construirlos por adelantado.
- Mika Mäntylä, Jari Vanhanen y Casper Lassenius, «A Taxonomy and an Initial Empirical Study of Bad Smells in Code», Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003.
- Wikipedia, «You aren't gonna need it». <https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it>
- Wikipedia, «Rule of three (computer programming)». <https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>
