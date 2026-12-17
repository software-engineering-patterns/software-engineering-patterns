---
title: Martillo de oro
slug: martillo-de-oro
category: anti-patterns
kind: anti-pattern
summary: Una herramienta o técnica familiar se aplica a cada problema, encaje o no, porque el equipo la conoce bien y ya tuvo éxito con ella.
aliases:
  - Ley del instrumento
  - Martillo de Maslow
  - Golden Hammer
  - Law of the instrument
  - Maslow's hammer
tags:
  - technology-choice
  - cognitive-bias
  - architecture
  - team-practices
related:
  - no-inventado-aquí
  - programación-de-culto-al-cargo
  - dependencia-del-proveedor
  - reinventar-la-rueda
  - efecto-de-plataforma-interna
  - ancla-de-barco
  - spike
  - registro-de-decisiones-de-arquitectura
---
# Martillo de oro

## Resumen

Un martillo de oro es la herramienta que un equipo coge sin importar cuál sea el trabajo. Funcionó de forma brillante una vez, todos la conocen, y por eso se convierte en la respuesta a cada problema nuevo: la base de datos relacional que también sirve como cola, como caché y como motor de búsqueda; el framework usado para una página estática; la expresión regular usada para analizar un formato de archivo. La herramienta por lo general es buena. El antipatrón está en el reflejo, que se salta la pregunta «¿qué necesita este problema?».

## También conocido como

La idea es anterior al software. Abraham Kaplan la llamó «la ley del instrumento» en *The Conduct of Inquiry* (1964), y Abraham Maslow le dio su forma más citada en *The Psychology of Science* (1966): «es tentador, si la única herramienta que tienes es un martillo, tratar todo como si fuera un clavo». Por eso también se oye «el martillo de Maslow». Brown y sus colegas llevaron el nombre Golden Hammer al vocabulario de antipatrones de software en *AntiPatterns* (1998). El [sesgo cognitivo](https://en.wikipedia.org/wiki/Cognitive_bias) subyacente se describe en Wikipedia bajo [ley del instrumento](https://en.wikipedia.org/wiki/Law_of_the_instrument).

## Síntomas

- **La misma respuesta a preguntas distintas.** Cada discusión de diseño termina con la misma tecnología, y las alternativas ni siquiera se escriben, mucho menos se evalúan.
- **Requisitos doblados para que encajen en la herramienta.** «No podemos admitir esa consulta, la base de datos no lo hace bien», cuando el requisito es legítimo y otras herramientas lo gestionan con facilidad.
- **Rodeos heroicos.** Existen grandes cantidades de código para hacer que la herramienta haga algo para lo que no se diseñó: un programador de trabajos hecho a mano sobre una tabla relacional, un motor de búsqueda construido con consultas `LIKE`, una máquina de estados codificada en la configuración de la herramienta de compilación.
- **Experiencia profunda y estrecha.** El equipo conoce un producto extremadamente bien y tiene poco contacto con cualquier otra cosa. Las entrevistas de contratación filtran por ese producto con nombre y apellido.
- **Identidad de proveedor o de framework.** El equipo se describe por su herramienta («somos una tienda Kafka») en lugar de por los problemas que resuelve.
- **Problemas de rendimiento y de corrección en los bordes.** La herramienta funciona para el caso común y falla de mala manera en los casos que nunca debió gestionar.

## Causas

- **El éxito pasado.** Una herramienta que resolvió un problema difícil se gana la confianza, y la confianza se convierte en hábito. Brown y sus colegas señalan exactamente esto: un equipo que invirtió mucho en una tecnología y se hizo competente con ella la aplica en todas partes.
- **La inversión hundida.** Las licencias, la formación y las herramientas internas hacen que la herramienta familiar parezca gratis y que cualquier otra cosa parezca cara. Esto se solapa con la falacia del [coste hundido](https://en.wikipedia.org/wiki/Sunk_cost).
- **Comodidad e identidad.** Aprender una herramienta nueva significa volver a ser principiante, frente a los colegas.
- **Incentivos organizacionales.** Un equipo de plataforma que se mide por la adopción de su plataforma la va a impulsar para cada caso de uso.
- **Falta de exposición.** Si nunca has visto un almacén columnar, un broker de mensajes o un generador de parsers, no puedes reconocer el problema que resuelven.
- **Marketing y moda.** Una herramienta de moda se convierte en la opción predeterminada antes de que alguien verifique si encaja, lo que se acerca a la [Programación de culto al cargo](../programación-de-culto-al-cargo/).

## Consecuencias

- **Complejidad accidental.** El código que hace que una herramienta haga aquello para lo que no se construyó es más grande, más lento y más frágil que el código que usa la herramienta correcta.
- **Bugs de corrección ocultos.** La herramienta gestiona los casos que imaginaron sus diseñadores. Tus casos límite quedan fuera, a menudo en silencio.
- **Dependencia.** Cuantos más problemas resuelves con un producto, más difícil se hace cambiarlo, lo que lleva a la [Dependencia del proveedor](../dependencia-del-proveedor/).
- **Habilidades estancadas.** El conocimiento del equipo se estrecha, lo que hace que el siguiente problema también parezca un clavo.
- **Soluciones simples que se pasan por alto.** A veces la herramienta correcta es ninguna herramienta: una función simple, un archivo, un trabajo de cron.

El martillo de oro es fácil de confundir con dos vecinos. [No inventado aquí](../no-inventado-aquí/) rechaza las herramientas externas a favor de construir las propias; el martillo de oro rechaza las herramientas externas a favor de la que ya tienes. A menudo coexisten, porque la herramienta interna se convierte en el martillo. [Reinventar la rueda](../reinventar-la-rueda/) construye algo que ya existe; un martillo de oro con frecuencia te obliga a reinventar ruedas encima de la herramienta equivocada, como muestra el ejemplo.

## Ejemplo

Un equipo tiene fama por sus expresiones regulares. Validan entradas con ellas, enrutan solicitudes con ellas y extraen datos de los logs con ellas, casi siempre con éxito. Así que cuando finanzas pide una importación masiva de pedidos a partir de una exportación CSV, las expresiones regulares son la opción obvia.

```typescript
export interface ImportedOrder {
  customer: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  orderDate: string;
}

const HEADER = "customer,sku,quantity,unit_price,order_date";
const LINE = /^([^,]*),([A-Z0-9-]+),(\d+),(\d+)\.(\d{2}),(\d{4}-\d{2}-\d{2})$/;

export function importOrders(csv: string): ImportedOrder[] {
  const [header, ...lines] = csv.split("\n");
  if (header.trim() !== HEADER) throw new Error("Unexpected header");

  return lines.filter((line) => line.trim() !== "").map((line, i) => {
    const m = LINE.exec(line);
    if (!m) throw new Error(`Line ${i + 2} is malformed: ${line}`);
    return {
      customer: m[1],
      sku: m[2],
      quantity: Number(m[3]),
      unitPriceCents: Number(m[4]) * 100 + Number(m[5]),
      orderDate: m[6],
    };
  });
}
```

Pasa cada prueba que escribió el equipo. Después llegan las exportaciones reales:

- **`"Smith, Jane",MUG-01,2,15.00,2026-03-01`**: un campo entre comillas que contiene una coma, lo que el formato CSV permite. La línea se rechaza.
- **Finales de línea de Windows.** Cada línea termina en `\r`, así que el grupo final de la fecha nunca coincide.
- **`"Acme ""Wholesale"" Ltd"`**: una comilla escapada dentro de un campo entre comillas. Coincide, y el nombre del cliente se guarda con los caracteres de comillas todavía dentro.
- **Un valor entre comillas que abarca dos líneas**, lo que también es CSV válido. La importación divide un registro en dos líneas rotas.
- **`2026-02-30`**: coincide perfectamente con el patrón de fecha y no es una fecha.

Cada fallo recibe un parche, y el patrón crece hasta convertirse en una línea ilegible de escapes que todavía se pierde casos. El problema real es que el CSV con comillas tiene una gramática, documentada en el [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180), y una gramática con campos entre comillas y de varias líneas pide un parser, no un patrón línea por línea. La habilidad genuina del equipo con las expresiones regulares es la razón por la que no lo notaron.

## Solución refactorizada

La cura no es prohibir el martillo. Es poner un paso corto y honesto entre el problema y la herramienta: describe el problema, lista dos o tres enfoques candidatos y elige. Para un formato de archivo con una especificación, los candidatos son una biblioteca de CSV bien probada o un parser pequeño que siga la especificación. Cualquiera de los dos es mejor que una expresión regular. Aquí hay un parser compacto, para que el ejemplo siga siendo autocontenido, con la validación del dominio separada del análisis.

```typescript
// RFC 4180 style: quoted fields, escaped quotes, CRLF or LF, embedded newlines.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

function parseCents(value: string): number {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim()); // a regex is the right tool here
  if (!m) throw new Error(`Invalid price: ${value}`);
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

function parseIsoDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Invalid date: ${value}`);
  }
  return value;
}

export function importOrders(csv: string): ImportedOrder[] {
  const [header, ...records] = parseCsv(csv);
  if (header?.join(",") !== HEADER) throw new Error("Unexpected header");

  return records.map(([customer, sku, quantity, price, date], i) => {
    if (date === undefined) throw new Error(`Record ${i + 1} has too few fields`);
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) throw new Error(`Record ${i + 1}: bad quantity`);
    return { customer, sku, quantity: qty, unitPriceCents: parseCents(price), orderDate: parseIsoDate(date) };
  });
}

// Usage
const sample = 'customer,sku,quantity,unit_price,order_date\r\n"Smith, Jane",MUG-01,2,15.00,2026-03-01\r\n';
console.assert(importOrders(sample)[0].customer === "Smith, Jane");
```

Fíjate en que una expresión regular sobrevive, dentro de `parseCents`, donde la entrada de verdad es un patrón regular simple. Escapar del martillo de oro no significa abandonar una buena herramienta; significa usarla donde encaja. La validación de fechas se movió a la API de fechas, que sabe que febrero no tiene día 30. Cada herramienta hace aquello en lo que es buena.

A nivel de arquitectura, la misma disciplina tiene este aspecto:

1. **Escribe el problema antes que la solución.** ¿Cuáles son los patrones de acceso, las necesidades de consistencia, los volúmenes, los modos de fallo?
2. **Nombra al menos dos alternativas,** incluidas «usar lo que tenemos» y «no usar nada». Registra la elección y las opciones rechazadas en un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/).
3. **Haz un [Spike](../spike/) con tiempo acotado** cuando la opción desconocida parezca prometedora, para que la decisión se base en evidencia en lugar de comodidad.
4. **Amplía la exposición del equipo.** Los grupos de lectura, la rotación entre equipos y los pequeños experimentos internos hacen reconocible el siguiente problema desconocido.
5. **Acepta un poco de diversidad, no el caos.** La [Persistencia políglota](../persistencia-políglota/) es la versión deliberada de «almacenes distintos para necesidades distintas». El fallo opuesto, una herramienta nueva para cada problema, conlleva su propio coste operativo.

## Cuándo usarlo

Estandarizar en una herramienta familiar a menudo es la decisión correcta, siempre y cuando sea una decisión:

- **Equipos pequeños con capacidad operativa limitada.** Operar bien una base de datos es mejor que operar mal cuatro. Una pila aburrida y bien entendida es una ventaja real.
- **Cuando el encaje es lo bastante bueno y la brecha es pequeña.** Si la herramienta familiar gestiona limpiamente el 95 % de la necesidad y el 5 % restante es barato de gestionar, cambiar rara vez vale la pena.
- **Prototipos y spikes.** Usa lo que conoces para aprender rápido; revisa la elección si el prototipo sobrevive.
- **Estandarización deliberada de la plataforma.** Una organización puede elegir una lista corta de tecnologías admitidas para reducir la carga operativa, con un proceso explícito de excepciones.

## Cuándo no usarlo

- **Cuando estás escribiendo código de rodeo para que la herramienta encaje.** Ese código es el coste del martillo, y crece.
- **Cuando el problema tiene una solución especializada conocida.** El análisis sintáctico, la búsqueda, la programación de tareas, las zonas horarias, la criptografía y la aritmética de dinero son áreas donde existe la herramienta correcta y la equivocada falla de forma sutil.
- **Cuando aparecen fallos de corrección en los bordes.** Los bugs de casos límite que se repiten en un área por lo general significan que la herramienta no modela el problema.
- **Cuando los límites de la herramienta le dan forma al producto.** Si estás diciendo que no a requisitos razonables por culpa de la herramienta, la herramienta está tomando decisiones de producto.
- **Cuando la elección nunca se discutió.** Si nadie puede explicar por qué esta herramienta encaja con este problema, es un reflejo, no una decisión.

## Patrones relacionados

- [No inventado aquí](../no-inventado-aquí/): rechazar las soluciones externas a favor de construir las propias; a menudo alimenta un martillo de oro.
- [Programación de culto al cargo](../programación-de-culto-al-cargo/): adoptar herramientas y rituales sin entender por qué funcionan.
- [Dependencia del proveedor](../dependencia-del-proveedor/): la dependencia que se profundiza conforme un producto se usa para todo.
- [Reinventar la rueda](../reinventar-la-rueda/): el código de rodeo que un martillo de oro te obliga a escribir.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): construir una mala copia de una plataforma dentro de la herramienta familiar.
- [Ancla de barco](../ancla-de-barco/): una herramienta adoptada y conservada a pesar de ser inútil; un martillo de oro se usa demasiado, un ancla de barco nada.
- [Spike](../spike/): una forma barata de evaluar una opción desconocida antes de decidir.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): registra las alternativas consideradas, lo que mantiene honestas las decisiones.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. La descripción de Golden Hammer como antipatrón de software. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Abraham H. Maslow, *The Psychology of Science: A Reconnaissance*, Harper & Row, 1966. La fuente de la frase del martillo y el clavo.
- Abraham Kaplan, *The Conduct of Inquiry: Methodology for Behavioral Science*, Chandler, 1964. La anterior «ley del instrumento».
- Y. Shafranovich, «Common Format and MIME Type for Comma-Separated Values (CSV) Files», RFC 4180, 2005. <https://www.rfc-editor.org/rfc/rfc4180>
- Michael T. Nygard, «Documenting Architecture Decisions», blog de Cognitect, 2011. La propuesta original de los registros de decisiones de arquitectura.
- Neal Ford, Mark Richards, Pramod Sadalage y Zhamak Dehghani, *Software Architecture: The Hard Parts*, O'Reilly, 2021. El análisis de concesiones como la habilidad arquitectónica central.
- Martin Fowler, «Polyglot Persistence», martinfowler.com, 2011. <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Wikipedia, «Law of the instrument». <https://en.wikipedia.org/wiki/Law_of_the_instrument>
