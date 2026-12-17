---
title: Gestión de hongos
slug: gestión-de-hongos
category: anti-patterns
kind: anti-pattern
summary: A los desarrolladores se les mantiene lejos de las personas usuarias, del contexto del negocio y de las decisiones, y se les alimenta con requisitos de segunda mano, así que construyen exactamente lo que se les transmitió y no lo que se necesitaba.
aliases:
  - Mantener a oscuras
  - Teoría de los hongos de la gestión
  - Mushroom Management
  - Kept in the dark
  - Mushroom theory of management
tags:
  - management
  - communication
  - requirements
  - team-organization
related:
  - equipo-multifuncional
  - equipo-alineado-al-flujo
  - dogfooding
  - historia-de-usuario
  - dado-cuando-entonces
  - retrospectiva
  - ley-de-conway
  - parálisis-por-análisis
---
# Gestión de hongos

## Resumen

La [gestión de hongos](https://en.wikipedia.org/wiki/Mushroom_management) es la práctica de mantener a la gente a oscuras y alimentarla, para usar la versión educada del dicho, con abono. En el software suele tomar una forma específica: a los desarrolladores se les mantiene deliberadamente lejos de las personas que van a usar el sistema. Los requisitos les llegan de segunda mano, a través de analistas, responsables, equipos de cuentas o arquitectos, y las preguntas viajan de vuelta por la misma cadena, lentamente, si es que viajan. Los desarrolladores también saben poco sobre por qué importa el trabajo, qué cambió en el negocio o cómo le va a su software en producción.

El resultado es software que implementa con fidelidad la descripción transmitida y no atina a la necesidad real. Brown, Malveau, McCormick y Mowbray lo incluyen en *AntiPatterns* (1998), y describen una política explícita en algunas organizaciones de aislar a los desarrolladores de las personas usuarias finales, con la teoría de que eso los mantiene centrados y protege a las personas usuarias de sus preguntas.

## También conocido como

«Mantener a oscuras», o la teoría de los hongos de la gestión. Se solapa con el principio de [necesidad de saber](https://en.wikipedia.org/wiki/Need_to_know) aplicado mucho más allá de la seguridad, y con un [silo de información](https://en.wikipedia.org/wiki/Information_silo) donde el silo es el propio equipo de desarrollo.

Distínguela de sus vecinos. La [Ley de Conway](../ley-de-conway/) explica por qué un equipo aislado construye un sistema cuyas fronteras reflejan el aislamiento; la gestión de hongos es la decisión de gestión que crea el aislamiento. La [Parálisis por análisis](../parálisis-por-análisis/) es demasiado análisis antes de construir; la gestión de hongos es un análisis que hizo alguien más y que se entrega sin su contexto. Y el problema del [Diseño por comité](../diseño-por-comité/) es que hay demasiadas voces en el diseño; aquí las personas que construyen el sistema tienen muy poca voz.

## Síntomas

- **Los desarrolladores nunca han conocido a una persona usuaria.** Pregúntale al equipo cuándo vio por última vez a alguien usar el producto, y la respuesta es «nunca» o «en la demo del lanzamiento».
- **Los requisitos llegan como especificaciones terminadas.** Los tickets describen la solución en detalle («añadir una exportación a CSV con estas columnas») sin decir qué problema resuelve.
- **Las preguntas suben por una cadena y vuelven cambiadas.** Un desarrollador le pregunta a una analista, que le pregunta a un responsable de producto, que le pregunta al líder de la cuenta del cliente. La respuesta llega una semana después y responde una pregunta ligeramente distinta.
- **«¿Por qué estamos construyendo esto?» no tiene respuesta,** o la respuesta es «el cliente lo pidió».
- **Sorpresas en la aceptación.** Las funcionalidades pasan la revisión interna y después las personas usuarias las rechazan o las ignoran, porque a la especificación se le escapó algo que cualquier persona usuaria habría mencionado en cinco minutos.
- **Los datos de producción están vedados.** El equipo no puede ver la analítica de uso, los tickets de soporte ni los informes de errores, así que se entera de los problemas por las escalaciones.
- **La estrategia se anuncia, no se comparte.** Las reorganizaciones, los cambios de prioridad y los proyectos cancelados llegan sin explicación.
- **Bajo compromiso.** Los desarrolladores dejan de proponer mejoras porque no pueden saber cuáles importarían.

## Causas

- **Proteger la relación con el cliente.** Los gestores de cuenta o los consultores temen que los desarrolladores prometan cosas, digan algo inadecuado o revelen problemas. Mantenerlos separados parece más seguro.
- **Proteger el tiempo de los desarrolladores.** Los responsables creen que hablar con las personas usuarias es una distracción del código. La creencia por lo general sale al revés, porque el coste de construir lo equivocado empequeñece el tiempo ahorrado.
- **División del trabajo por roles.** Una organización estructurada para que los analistas analicen, los arquitectos diseñen y los desarrolladores implementen se pasará documentos entre esos roles por defecto.
- **Control y poder.** La información es influencia. Los responsables que son el único canal hacia el cliente o hacia la estrategia se vuelven indispensables.
- **Subcontratación y contratos.** Cuando el equipo de desarrollo trabaja para un proveedor, las capas contractuales entre el proveedor y el cliente a menudo bloquean el contacto directo.
- **Desconfianza.** En las organizaciones con lo que Ron Westrum llama culturas patológicas o burocráticas, la información fluye mal por diseño; la gente la acapara o sigue los canales en lugar de compartirla con quien la necesita.

## Consecuencias

- **Lo equivocado se construye correctamente.** Cada entrega de manos pierde contexto, así que la funcionalidad entregada satisface el ticket y no a la persona usuaria.
- **Bucles largos de retroalimentación.** Los errores de comprensión salen a la luz solo en la aceptación o en producción, que es el momento más caro para descubrirlos.
- **Los desarrolladores no pueden hacer buenas concesiones.** Cada decisión de diseño involucra concesiones (rendimiento frente a flexibilidad, simplicidad frente a cobertura) que dependen de cómo se va a usar el sistema. Sin ese conocimiento, los desarrolladores adivinan.
- **La usabilidad sufre.** Las cosas pequeñas que las personas usuarias habrían notado de inmediato (el orden de los campos, los atajos de teclado, la unidad en la que se muestra un número) pasan desapercibidas.
- **La moral y la retención caen.** Las personas que no entienden el propósito de su trabajo se desconectan. La investigación de Amy Edmondson sobre la [seguridad psicológica](https://en.wikipedia.org/wiki/Psychological_safety) muestra que los equipos aprenden mejor cuando las personas se sienten libres de hacer preguntas y plantear problemas, lo que la gestión de hongos desalienta.
- **Los intermediarios se convierten en cuellos de botella.** Toda la comunicación pasa por unas cuantas personas, que se sobrecargan y se vuelven indispensables.

## Ejemplo

Una empresa de distribución construyó una app de preparación de pedidos para dispositivos de mano en su almacén. El requisito vino de un responsable regional de operaciones, a través de una analista de negocio, hasta el equipo de desarrollo. El ticket decía: «Mostrar la lista de preparación de pedidos de un pedido, ordenada por SKU (unidad de mantenimiento de existencias), con una casilla por línea. Los preparadores marcan cada artículo cuando lo recogen. Enviar al terminar».

```typescript
export interface PickLine {
  sku: string;
  description: string;
  quantity: number;
  binLocation: string; // e.g. "A-03-2": aisle A, bay 3, shelf 2
}

export interface PickListItem extends PickLine {
  picked: boolean;
}

// Implemented exactly as specified.
export function buildPickList(lines: PickLine[]): PickListItem[] {
  return [...lines]
    .sort((a, b) => a.sku.localeCompare(b.sku))
    .map((line) => ({ ...line, picked: false }));
}

export function submit(items: PickListItem[]): { ok: boolean; missing: string[] } {
  const missing = items.filter((i) => !i.picked).map((i) => i.sku);
  return { ok: missing.length === 0, missing };
}
```

La app pasó la revisión y coincidía con el ticket. En el almacén, falló. Ordenar por SKU enviaba a los preparadores de un lado a otro del edificio, porque el orden de los SKU no tiene nada que ver con el orden de las estanterías. Los preparadores usan guantes y no pueden tocar con confianza casillas pequeñas, así que lo marcaban todo al final, lo que hacía inútil `picked`. Y cuando un contenedor estaba vacío, la única forma de enviar era marcar un artículo que nunca se recogió, así que el inventario se desviaba.

Cualquier surtidor les habría dicho a los desarrolladores las tres cosas en una caminata de diez minutos por los pasillos. Ninguna de las personas de la cadena entre ellos pensó en mencionarlo, porque ninguna de ellas prepara pedidos.

## Solución refactorizada

Brown y sus colegas recomiendan involucrar directamente a las personas usuarias en el desarrollo, con prototipos y revisiones frecuentes para que los malentendidos salgan a la luz pronto. Hoy las herramientas usuales son:

- **Pon a los desarrolladores en contacto con las personas usuarias.** Visitas a las instalaciones, acompañamiento, participar en llamadas de soporte y sesiones de usabilidad. Esto no significa que los desarrolladores se encarguen de la gestión del producto, solo que escuchen el problema de primera mano.
- **Organízate alrededor del flujo de valor.** Un [Equipo multifuncional](../equipo-multifuncional/) o un [Equipo alineado al flujo](../equipo-alineado-al-flujo/) tiene las habilidades de producto, diseño e ingeniería que necesita y una línea directa con sus personas usuarias, así que la información no cruza entregas de manos.
- **Escribe los requisitos como problemas.** Una [Historia de usuario](../historia-de-usuario/) dice quién necesita qué y por qué, lo que invita a la conversación en lugar de reemplazarla.
- **Convierte las conversaciones en ejemplos ejecutables.** Los escenarios concretos en forma [Dado-cuando-entonces](../dado-cuando-entonces/), escritos con las personas usuarias, se convierten en pruebas de aceptación.
- **Usa tu propio producto.** Donde sea posible, el [Dogfooding](../dogfooding/) convierte al equipo en sus propias primeras personas usuarias.
- **Comparte el contexto y los datos.** Dale al equipo acceso a la analítica de uso, a los tickets de soporte y a las razones detrás de las prioridades, y hablad de ellos en una [Retrospectiva](../retrospectiva/) regular.

Después de que dos desarrolladores pasaron una mañana con los preparadores, los requisitos cambiaron de forma. El código nuevo refleja lo que vieron.

```typescript
export interface PickLine {
  sku: string;
  description: string;
  quantity: number;
  binLocation: string;
}

export type LineStatus =
  | { kind: "pending" }
  | { kind: "picked"; scannedAt: Date }
  | { kind: "short"; pickedQuantity: number; reason: "empty_bin" | "damaged" };

export interface PickTask extends PickLine {
  status: LineStatus;
}

// Bin "A-03-2" -> aisle "A", bay 3, shelf 2.
function parseBin(bin: string): { aisle: string; bay: number; shelf: number } {
  const [aisle = "", bay = "0", shelf = "0"] = bin.split("-");
  return { aisle, bay: Number(bay), shelf: Number(shelf) };
}

// Serpentine route: up the first aisle, back down the next, and so on.
export function buildPickRoute(lines: PickLine[]): PickTask[] {
  const aisleIndex = (a: string) => a.charCodeAt(0) - "A".charCodeAt(0);
  return [...lines]
    .sort((x, y) => {
      const a = parseBin(x.binLocation);
      const b = parseBin(y.binLocation);
      if (a.aisle !== b.aisle) return aisleIndex(a.aisle) - aisleIndex(b.aisle);
      const forward = aisleIndex(a.aisle) % 2 === 0;
      return (forward ? a.bay - b.bay : b.bay - a.bay) || a.shelf - b.shelf;
    })
    .map((line) => ({ ...line, status: { kind: "pending" } }));
}

// Pickers scan the item barcode instead of tapping a checkbox.
export function scan(tasks: PickTask[], scannedSku: string, at = new Date()): PickTask[] {
  const index = tasks.findIndex((t) => t.sku === scannedSku && t.status.kind === "pending");
  if (index === -1) throw new Error(`Unexpected item ${scannedSku}`);
  return tasks.map((t, i) => (i === index ? { ...t, status: { kind: "picked", scannedAt: at } } : t));
}

// An empty bin is a normal event, reported honestly, not a forced tick.
export function reportShort(tasks: PickTask[], sku: string, pickedQuantity: number, reason: "empty_bin" | "damaged"): PickTask[] {
  return tasks.map((t) => (t.sku === sku && t.status.kind === "pending" ? { ...t, status: { kind: "short", pickedQuantity, reason } } : t));
}

export function canSubmit(tasks: PickTask[]): boolean {
  return tasks.every((t) => t.status.kind !== "pending");
}

// Acceptance example agreed with the pickers:
// Given an order with items in A-05, B-02 and A-01
// When the route is built
// Then the picker visits A-01, A-05, then B-02
const route = buildPickRoute([
  { sku: "SKU-778", description: "Packing tape", quantity: 2, binLocation: "A-05-1" },
  { sku: "SKU-104", description: "Box, medium", quantity: 10, binLocation: "B-02-3" },
  { sku: "SKU-990", description: "Labels", quantity: 1, binLocation: "A-01-2" },
]);
console.assert(route.map((t) => t.binLocation).join(",") === "A-01-2,A-05-1,B-02-3");
```

El código no es mucho más complejo que antes. Lo que cambió es la información que le dio forma: el orden de la ruta en lugar del orden de los SKU, el escaneo en lugar de los toques, y un «preparación de pedidos incompleto» explícito en lugar de una mentira. Nada de eso requirió ingeniería ingeniosa. Requirió desarrolladores a quienes se les permitiera ver el trabajo.

El cambio organizacional importa más que el código. Una secuencia práctica:

1. **Empieza en pequeño.** Invita a un desarrollador a una sesión con personas usuarias por sprint. El beneficio por lo general es obvio en unas semanas.
2. **Reescribe algunos tickets como problemas,** con la persona usuaria y la razón, y pídele al equipo que proponga soluciones.
3. **Abre los datos.** Dale al equipo acceso de lectura a la analítica del producto y a los tickets de soporte.
4. **Acorta la cadena.** Haz que la persona dueña del producto sea parte del equipo y no un relevo entre el equipo y otro relevo.
5. **Explica las decisiones.** Cuando cambien las prioridades, di por qué. La investigación de Westrum, usada después por Forsgren, Humble y Kim en *Accelerate*, asocia las culturas de alta confianza que comparten información con un mejor desempeño en la entrega.

## Cuándo usarlo

Cierta separación entre los desarrolladores y las personas usuarias, o entre los desarrolladores y cierta información, es deliberada y razonable:

- **Información confidencial.** Las adquisiciones no anunciadas, los despidos con restricciones legales y los incidentes de seguridad bajo investigación pueden requerir de verdad un tratamiento de necesidad de saber.
- **Datos regulados de las personas usuarias.** Puede que a los desarrolladores no se les permita ver datos de pacientes o de pagos, aunque todavía pueden conocer a las personas usuarias y ver el uso anonimizado.
- **Proteger el tiempo de las personas usuarias.** Las personas usuarias tienen trabajo. Un responsable de producto que agrupa las preguntas y programa sesiones está ayudando, no escondiendo, siempre y cuando los desarrolladores asistan.
- **Periodos cortos y centrados.** Proteger a un equipo de las interrupciones unos días para terminar la corrección de un incidente es enfoque, no gestión de hongos, siempre que al equipo se le informe después.

## Cuándo no usarlo

- **Desarrollo de productos de cualquier tipo.** Construir software para personas usuarias que nunca conoces es el núcleo del antipatrón.
- **Cuando la aceptación sigue fallando.** Los rechazos repetidos de funcionalidades que coincidían con la especificación significan que la especificación está perdiendo información en el camino.
- **Cuando los desarrolladores no pueden explicar por qué importa una funcionalidad.** Van a hacer malas concesiones dentro de ella.
- **Cuando los intermediarios están sobrecargados.** Si cada pregunta espera a la misma persona, la cadena es el cuello de botella.
- **Como sustituto de la confianza.** Si a los desarrolladores se les mantiene lejos de las personas usuarias porque podrían decir algo inadecuado, arregla eso con acompañamiento y normas claras, no con aislamiento.

## Patrones relacionados

- [Equipo multifuncional](../equipo-multifuncional/): pone las habilidades y el contacto con las personas usuarias en un solo equipo.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): un equipo alineado a un flujo de trabajo para un segmento de personas usuarias, con retroalimentación directa de él.
- [Historia de usuario](../historia-de-usuario/): un formato de requisitos que lleva el quién y el por qué, e invita a la conversación.
- [Dado-cuando-entonces](../dado-cuando-entonces/): ejemplos concretos escritos con las personas usuarias que se convierten en pruebas.
- [Dogfooding](../dogfooding/): ser tu propia persona usuaria es la cura más directa.
- [Retrospectiva](../retrospectiva/): un foro regular para sacar a la luz lo que el equipo no sabe.
- [Ley de Conway](../ley-de-conway/): un equipo aislado produce un sistema con la forma de su aislamiento.
- [Parálisis por análisis](../parálisis-por-análisis/): a menudo se encuentra en las mismas organizaciones, donde el análisis está separado de la construcción.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. La entrada original de Mushroom Management.
- Ron Westrum, «A typology of organisational cultures», *Quality and Safety in Health Care* 13 (supl. 2), 2004. Culturas patológicas, burocráticas y generativas, definidas por cómo fluye la información.
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution Press, 2018. Relaciona la cultura generativa de Westrum con el desempeño en la entrega de software.
- Amy C. Edmondson, *The Fearless Organization: Creating Psychological Safety in the Workplace for Learning, Innovation, and Growth*, Wiley, 2018.
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution Press, 2019. <https://teamtopologies.com/book>
- Kent Beck con Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004. La participación del cliente real como práctica central.
- Marty Cagan, *Inspired: How to Create Tech Products Customers Love*, 2.ª edición, Wiley, 2017. Sostiene que los ingenieros deberían participar directamente en el descubrimiento del producto.
- Tom DeMarco y Timothy Lister, *Peopleware: Productive Projects and Teams*, 3.ª edición, Addison-Wesley, 2013.
- Wikipedia, «Mushroom management». <https://en.wikipedia.org/wiki/Mushroom_management>
