---
title: Chapado en oro
slug: chapado-en-oro
category: anti-patterns
kind: anti-pattern
summary: Añadir funcionalidades, pulido o flexibilidad más allá de lo que se pidió, por iniciativa propia del equipo, pasado el punto en que aporta valor.
aliases:
  - Chapado en oro del desarrollador
  - Chapado en oro de los requisitos
  - Gold Plating
  - Developer Gold-Plating
  - Requirements Gold-Plating
tags:
  - scope-management
  - project-management
  - simplicity
  - product-development
related:
  - no-vas-a-necesitarlo
  - optimización-prematura
  - gran-diseño-por-adelantado
  - generalidad-especulativa
  - definición-de-terminado
  - producto-mínimo-viable
  - historia-de-usuario
  - efecto-del-segundo-sistema
---
# Chapado en oro

## Resumen

El chapado en oro es seguir trabajando en una funcionalidad después de que cumple sus requisitos: añadir opciones, formatos, ajustes o pulido extra que nadie pidió, porque el desarrollador o el equipo cree que al cliente le va a encantar. Cada adición parece generosa, pero consume tiempo que el plan no incluía, añade código que se debe probar y mantener e introduce riesgos que el cliente nunca aceptó. El [artículo de Wikipedia](https://en.wikipedia.org/wiki/Gold_plating_(project_management)) lo describe como trabajar en un proyecto más allá del punto de rendimientos decrecientes, y los cuerpos de conocimiento de la gestión de proyectos como PMBOK (A Guide to the Project Management Body of Knowledge) y PRINCE2 lo tratan como una mala práctica.

## También conocido como

*Rapid Development* de Steve McConnell lista dos errores clásicos relacionados: el chapado en oro del desarrollador, donde los ingenieros añaden funcionalidades técnicamente interesantes, y el chapado en oro de los requisitos, donde la especificación misma pide más de lo que el producto necesita. Ambos comparten una raíz: trabajo que en realidad nadie con autoridad para priorizar eligió.

El chapado en oro es fácil de confundir con el [crecimiento descontrolado del alcance](https://en.wikipedia.org/wiki/Scope_creep). El crecimiento descontrolado del alcance viene de fuera del equipo, como un flujo de solicitudes sin control de clientes o interesados. El chapado en oro viene de dentro, como trabajo que el equipo ofrece por su cuenta. Ambos expanden el alcance sin una decisión; necesitan conversaciones distintas para corregirse.

## Síntomas

- **Pull requests más grandes que el ticket.** La historia decía «exportar los pedidos como CSV»; el cambio añade Excel, JSON, un selector de columnas y exportaciones programadas.
- **Trabajo de «ya que estaba ahí».** Extras justificados por conveniencia y no por ninguna solicitud.
- **Opciones que nadie configura.** Pantallas de ajustes llenas de interruptores cuyos valores nunca han cambiado del predeterminado.
- **Pulido en funcionalidades sin validar.** Animaciones, temas y gestión de casos límite para una funcionalidad que todavía no se le ha mostrado a una sola persona usuaria.
- **Estimaciones que siguen retrasándose en trabajo terminado.** La funcionalidad lleva una semana cumpliendo sus criterios de aceptación, pero «todavía no está del todo lista».
- **Sorpresa en la demo.** Los interesados ven capacidades que no pidieron y que o no quieren, o ahora suponen que serán estándar de aquí en adelante.

## Causas

- **Querer encantar.** Los desarrolladores se preocupan por su trabajo y quieren superar las expectativas. El impulso es bueno; actuar en función de él sin preguntar es el problema.
- **Ninguna definición clara de terminado.** Sin criterios de aceptación explícitos y una [Definición de terminado](../definición-de-terminado/) compartida, «terminado» pasa a ser cuestión de gustos.
- **Distancia del cliente.** Cuando los desarrolladores no pueden preguntarle fácilmente a una persona dueña del producto o a una persona usuaria, llenan los huecos con sus propias suposiciones sobre lo que estaría bien.
- **Curiosidad técnica.** Una biblioteca, un patrón o una técnica nueva es más interesante de aplicar que el requisito simple.
- **Miedo a que lo vuelvan a pedir.** «De todos modos van a querer JSON el próximo mes, así que lo añado ahora». Esta es la versión a nivel de funcionalidad del razonamiento contra el que argumenta [No vas a necesitarlo](../no-vas-a-necesitarlo/).
- **Holgura oculta.** Una estimación resultó generosa, y el tiempo extra se gasta en adiciones en lugar de devolverse al plan.
- **Especificaciones sobrecargadas.** Del lado de los requisitos, los interesados añaden elementos «deseables» a una especificación porque añadir a un documento parece gratis.

## Consecuencias

- **Sobrecostos y retrasos en el calendario.** El trabajo extra nunca estuvo en el plan, así que otro trabajo, que sí se pidió, lo espera.
- **Más código que mantener.** Cada formato, opción y ruta de código no solicitados necesita pruebas, documentación, revisión de seguridad y soporte, para siempre o hasta que alguien se atreva a quitarlos.
- **Más riesgo.** Las funcionalidades nuevas traen bugs nuevos. Un formato de exportación extra puede filtrar campos que el solicitado omitía con cuidado.
- **Expectativas elevadas.** El artículo de Wikipedia sobre el chapado en oro señala el mejor caso: el cliente acepta el trabajo extra, y después espera el mismo nivel de extras en cada proyecto futuro, al mismo precio.
- **Trabajo rechazado.** El peor caso es que el cliente no quiera los extras, o que choquen con algo que el cliente había planificado, y el esfuerzo se desperdicie.
- **Costes ocultos en los informes.** La velocidad y las estimaciones se hacen poco fiables porque se está gastando tiempo en trabajo que ningún elemento del backlog refleja.

## Ejemplo

El ticket dice: «Finanzas necesita descargar los pedidos de este mes como un archivo CSV para la conciliación. Columnas: ID del pedido, fecha, ID del cliente, total». La implementación que devolvió:

```typescript
type ExportFormat = "csv" | "tsv" | "json" | "ndjson" | "xlsx";
interface Order { id: string; placedAt: Date; customerId: string; customerEmail: string; totalCents: number; notes: string }

interface ExportOptions {
  format: ExportFormat;
  columns?: (keyof Order)[]; // user-selectable, defaults to every field
  dateFormat?: "iso" | "us" | "eu";
  gzip?: boolean;
  schedule?: { cron: string; recipients: string[] }; // email the export on a schedule
  theme?: "light" | "dark"; // for the xlsx header row
}

export async function exportOrders(orders: Order[], options: ExportOptions): Promise<Uint8Array> {
  const columns = options.columns ?? (Object.keys(orders[0] ?? {}) as (keyof Order)[]);
  const rows = orders.map((o) => columns.map((c) => formatValue(o[c], options.dateFormat ?? "iso")));
  switch (options.format) {
    case "csv": return encode(toDelimited(columns, rows, ","), options.gzip);
    case "tsv": return encode(toDelimited(columns, rows, "\t"), options.gzip);
    case "json": return encode(JSON.stringify(rows), options.gzip);
    case "ndjson": return encode(rows.map((r) => JSON.stringify(r)).join("\n"), options.gzip);
    case "xlsx": return buildWorkbook(columns, rows, options.theme ?? "light");
  }
}

declare function formatValue(v: unknown, style: "iso" | "us" | "eu"): string;
declare function toDelimited(header: string[], rows: string[][], sep: string): string;
declare function encode(text: string, gzip?: boolean): Promise<Uint8Array>;
declare function buildWorkbook(header: string[], rows: string[][], theme: "light" | "dark"): Promise<Uint8Array>;
```

Llevó tres semanas en lugar de tres días. Trajo una biblioteca de hojas de cálculo con sus propios avisos de seguridad, y una funcionalidad de programación que necesita un servicio de correo y un ejecutor de trabajos. Lo peor de todo, la exportación predeterminada de «todas las columnas» ahora incluye `customerEmail` y las `notes` de texto libre, datos personales que finanzas nunca pidió y que la política de retención de datos de la empresa dice que no deben salir del sistema de pedidos. Ninguna historia de usuario, ningún revisor y ninguna revisión de privacidad cubrieron nada de esto, porque nada de esto debía existir.

## Solución refactorizada

Construye exactamente lo que pide la historia, verifícalo contra los criterios de aceptación, entrégalo y convierte cada idea extra en una propuesta que la persona dueña de las prioridades pueda aceptar o rechazar. Mantén el código limpio y pequeño para que añadir el siguiente formato, si alguien lo pide, sea fácil.

```typescript
interface Order { id: string; placedAt: Date; customerId: string; customerEmail: string; totalCents: number; notes: string }

const HEADER = ["order_id", "placed_on", "customer_id", "total"] as const;

function csvField(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// The agreed columns, and only those, so personal data cannot leak by default.
export function ordersToCsv(orders: readonly Order[]): string {
  const lines = orders.map((o) =>
    [o.id, o.placedAt.toISOString().slice(0, 10), o.customerId, (o.totalCents / 100).toFixed(2)].map(csvField).join(","),
  );
  return [HEADER.join(","), ...lines].join("\r\n") + "\r\n";
}

// Usage, mirroring the acceptance criterion.
const csv = ordersToCsv([
  { id: "A-1001", placedAt: new Date("2026-11-03T10:15:00Z"), customerId: "C-77", customerEmail: "pat@example.com", totalCents: 4_250, notes: "leave at door" },
]);
console.assert(csv === "order_id,placed_on,customer_id,total\r\nA-1001,2026-11-03,C-77,42.50\r\n");
```

Veinte líneas, una prueba, entregado en un día. Las otras ideas del desarrollador siguen siendo valiosas como ideas, así que se convierten en elementos del backlog: «Finanzas quizá quiera una exportación mensual programada» y «¿Le ayudaría JSON al equipo de datos?». La persona dueña del producto le pregunta a finanzas, que dice que la exportación programada le ahorraría una hora al mes y que nadie necesita JSON. Una funcionalidad se construye a propósito; cuatro no se construyen en absoluto.

Hábitos que previenen el chapado en oro:

1. **Escribe los criterios de aceptación antes de empezar,** idealmente como ejemplos, y detente cuando pasen. Una [Historia de usuario](../historia-de-usuario/) con criterios concretos hace que «terminado» se pueda probar.
2. **Acordad una [Definición de terminado](../definición-de-terminado/)** que cubra la calidad (pruebas, revisión, documentación) para que el equipo no confunda terminar con añadir.
3. **Apunta las ideas, no las construyas.** Una nota breve en el backlog lleva un minuto y conserva la idea sin gastar la semana.
4. **Entrega en pequeño y pregunta.** Un [Producto mínimo viable](../producto-mínimo-viable/) o una primera versión delgada obtiene retroalimentación real, que es una guía mucho mejor para la siguiente funcionalidad que una suposición.
5. **Devuelve la holgura al plan.** Si una tarea termina antes, dilo; la siguiente prioridad es un mejor uso del tiempo que un pulido no solicitado.
6. **Revisa el alcance además de la corrección.** En la [Revisión de código](../revisión-de-código/), «¿esto es parte de la historia?» es una pregunta justa.

## Cuándo usarlo

Hacer más que el mínimo a veces es una elección deliberada y sana, siempre que sea una elección y no un hábito:

- **Calidad que las personas usuarias viven directamente.** La accesibilidad, los mensajes de error claros y los valores predeterminados sensatos son parte de hacer bien el trabajo, aunque el ticket haya olvidado mencionarlos. Ponlos en la definición de terminado para que dejen de ser extras.
- **Mejoras baratas y de bajo riesgo acordadas en el momento.** Si una adición de cinco minutos claramente ayuda, una palabra rápida con la persona dueña del producto convierte el chapado en oro en una decisión.
- **Exploración con tiempo acotado y etiquetada.** Los hack days y el tiempo para la innovación financian explícitamente ideas que nadie pidió.
- **Descubrimiento de producto.** Algunos extras son experimentos, como una funcionalidad entregada detrás de un indicador a un grupo pequeño para poner a prueba una hipótesis. Eso es aprendizaje con un presupuesto, no chapado en oro.
- **Trabajo artesanal sin restricciones de cliente.** Los proyectos personales y los ejercicios de aprendizaje son un buen lugar para pulir por el gusto de pulir.

## Cuándo no usarlo

- **Cuando hay un alcance, un presupuesto o una fecha límite fijos.** El trabajo no planificado le quita tiempo al trabajo planificado.
- **Cuando el extra toca datos sensibles, seguridad o cumplimiento.** Las funcionalidades sin revisar son riesgos sin revisar.
- **Cuando nadie les ha preguntado a las personas usuarias.** Tu suposición sobre lo que les encanta es una hipótesis; ponla a prueba antes de construirla.
- **Cuando la adición crea mantenimiento a largo plazo.** Los formatos, las integraciones y los ajustes nuevos siguen viviendo mucho después de que se olvida el esfuerzo.
- **Cuando el requisito central todavía no es sólido.** Pulir una funcionalidad que no funciona del todo es un desperdicio.

## Patrones relacionados

- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el principio de XP que contrarresta de forma más directa el chapado en oro a nivel de código.
- [Optimización prematura](../optimización-prematura/): velocidad no solicitada; el chapado en oro es funcionalidades y pulido no solicitados. Ambos gastan esfuerzo en un valor que nadie eligió.
- [Gran diseño por adelantado](../gran-diseño-por-adelantado/): diseñar para cada necesidad anticipada es chapado en oro en la etapa de diseño.
- [Generalidad especulativa](../generalidad-especulativa/): el olor de código que deja la extensibilidad que nadie necesitaba.
- [Definición de terminado](../definición-de-terminado/): un estándar compartido que hace explícito el «terminado».
- [Producto mínimo viable](../producto-mínimo-viable/): el opuesto deliberado, construir lo mínimo que pone a prueba una idea.
- [Historia de usuario](../historia-de-usuario/): un formato de requisitos cuyos criterios de aceptación marcan dónde detenerse.
- [Efecto del segundo sistema](../efecto-del-segundo-sistema/): la observación de Brooks de que un segundo sistema tiende a sobrecargarse con cada idea pospuesta, chapado en oro a la escala de un producto entero.

## Referencias y lecturas adicionales

- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996. Lista el chapado en oro del desarrollador y el de los requisitos entre los errores clásicos.
- Project Management Institute, *A Guide to the Project Management Body of Knowledge (PMBOK Guide)*, Project Management Institute. La referencia estándar para la gestión del alcance, con la que se juzga el chapado en oro.
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999. La fuente de la disciplina de «no vas a necesitarlo».
- Martin Fowler, «Yagni», martinfowler.com, 2015. Distingue los costes de construir, de retrasar y de cargar con funcionalidades innecesarias. <https://martinfowler.com/bliki/Yagni.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, edición de aniversario, Addison-Wesley, 1995.
- Eric Ries, *The Lean Startup*, Crown Business, 2011. Construir lo mínimo necesario para aprender qué quieren los clientes.
- Wikipedia, «Gold plating (project management)». <https://en.wikipedia.org/wiki/Gold_plating_(project_management)>
- Wikipedia, «Scope creep». <https://en.wikipedia.org/wiki/Scope_creep>
- Wikipedia, «Feature creep». <https://en.wikipedia.org/wiki/Feature_creep>
