---
title: Optimización prematura
slug: optimización-prematura
category: anti-patterns
kind: anti-pattern
summary: Hacer el código más rápido, más compacto o más ingenioso antes de saber si importa, sacrificando claridad a cambio de mejoras de rendimiento que no has medido.
aliases:
  - Optimizar sin medir
  - Premature Optimization
  - Optimizing Without Measuring
tags:
  - performance
  - simplicity
  - maintainability
  - profiling
related:
  - mantenlo-simple
  - no-vas-a-necesitarlo
  - problema-de-consultas-n-1
  - memoización
  - caché-lateral
  - chapado-en-oro
  - métricas-de-aplicación
  - martillo-de-oro
---
# Optimización prematura

## Resumen

La optimización prematura consiste en gastar esfuerzo de diseño y complejidad de código en el rendimiento antes de saber dónde están los problemas de rendimiento. Aparece como cachés hechas a mano, manipulación de bits, pools de objetos, datos desnormalizados y estructuras de datos ingeniosas en código que nunca fue lento, mientras el cuello de botella real se queda intacto en otro lugar. La frase viene del artículo de Donald Knuth de 1974, y la oración completa es más equilibrada que el eslogan: "We should forget about small efficiencies, say about 97% of the time: premature optimization is the root of all evil. Yet we should not pass up our opportunities in that critical 3%" (deberíamos olvidarnos de las pequeñas eficiencias, digamos el 97% del tiempo: la optimización prematura es la raíz de todos los males; sin embargo, no deberíamos dejar pasar nuestras oportunidades en ese 3% crítico). El antipatrón es la medición que falta, no la optimización.

## También conocido como

Optimizar sin medir, microoptimización, "velocidad por la velocidad misma". También vas a ver la ortografía británica en inglés, *premature optimisation*. Las reglas de la optimización de programas de Michael A. Jackson lo dicen sin rodeos: no lo hagas, y (solo para expertos) todavía no lo hagas.

## Síntomas

- **Código ingenioso sin un benchmark que lo respalde.** Desplazamientos de bits en lugar de divisiones, desenrollado manual de ciclos o análisis sintáctico escrito a mano, y ningún perfil ni prueba que muestre que la versión simple era demasiado lenta.
- **Cachés sin tasa de aciertos.** Una capa de [Memoización](../memoización/) o una caché en proceso que nadie midió, sin una historia de invalidación y sin una métrica que muestre que ayuda.
- **Pools de objetos y reutilización de buffers en lenguajes con recolección de basura** para objetos que son baratos de asignar, lo que agrega bugs de ciclo de vida para ahorrar microsegundos.
- **Datos desnormalizados "por velocidad"** en un sistema con unos cuantos miles de filas, que ahora necesita lógica de sincronización para mantenerse consistente.
- **Discusiones de diseño que empiezan por el rendimiento.** La primera pregunta sobre una funcionalidad nueva es "¿pero es rápida?" en lugar de "¿es correcta, y alguien la necesita?".
- **Comentarios como "así es más rápido".** Afirmaciones de velocidad sin ningún número.
- **Páginas lentas de las que el código optimizado no forma parte.** El checkout tarda tres segundos, y la función cuidadosamente ajustada del equipo representa dos milisegundos de eso.

## Causas

- **La intuición sobre el rendimiento no es confiable.** Las reglas de programación de Rob Pike abren con la observación de que no puedes saber dónde va a pasar su tiempo un programa, porque los cuellos de botella aparecen en lugares sorprendentes. Sin un perfilador, la gente optimiza lo que parece caro, no lo que lo es.
- **Optimizar es divertido y visible.** Recortar microsegundos es un acertijo satisfactorio con un marcador claro, más gratificante de inmediato que aclarar un modelo de dominio.
- **Hábitos de otros contextos.** Las técnicas que importaban en C embebido, en motores de videojuegos o en el trading de alta frecuencia se llevan a un servicio web donde el viaje de ida y vuelta a la base de datos domina todo.
- **Miedo a la escala futura.** "¿Y si tenemos un millón de usuarios?" lleva a complejidad para una carga que quizá nunca llegue, la forma de rendimiento de [No vas a necesitarlo](../no-vas-a-necesitarlo/).
- **No hay herramientas de medición.** Si no puedes perfilar ni rastrear producción con facilidad, cada decisión de rendimiento es una suposición.
- **Leer a Knuth al revés.** Algunos equipos toman "la optimización prematura es mala" como permiso para ignorar por completo el rendimiento, lo que crea el problema opuesto.

## Consecuencias

- **Código más difícil sin beneficio.** El código ingenioso es más difícil de leer, revisar y cambiar. El costo se paga cada vez que alguien lo toca; la ganancia de velocidad puede ser cero.
- **Bugs nuevos.** Las cachés sirven datos viejos, los pools tienen fugas o reutilizan objetos que todavía estaban referenciados, y los trucos manuales se rompen en los casos límite (números negativos, Unicode, desbordamiento).
- **El cuello de botella real sobrevive.** El esfuerzo gastado en una función que corre durante microsegundos es esfuerzo que no se gasta en la consulta que corre durante segundos.
- **Diseños atrapados.** Las optimizaciones estructurales como las tablas desnormalizadas o los formatos binarios hechos a la medida son caras de deshacer cuando cambian los requisitos.
- **Confianza engañosa.** El equipo cree que el sistema "ya está optimizado" y deja de buscar.
- **La falla opuesta también es real.** Ignorar el rendimiento en decisiones que son caras de cambiar después, como los patrones de acceso a datos, la granularidad de las API y la complejidad algorítmica con entradas grandes, no es evitar la optimización prematura; es un error de diseño.

## Ejemplo

Una página de historial de pedidos es lenta. Un desarrollador, seguro de que el formato es el punto caliente, reescribe el formateador con una caché hecha a mano y trucos con enteros.

```typescript
interface OrderRow { id: string; customerId: string; placedAt: Date; totalCents: number }
interface LineRow { orderId: string; sku: string; quantity: number }
interface Db {
  ordersFor(customerId: string): Promise<OrderRow[]>;
  linesFor(orderId: string): Promise<LineRow[]>;
}

// "Optimized" money formatting: a cache plus integer arithmetic.
const formatCache = new Map<number, string>();
function formatCents(cents: number): string {
  const hit = formatCache.get(cents);
  if (hit !== undefined) return hit;
  const dollars = (cents / 100) | 0; // truncates toward zero; wraps for very large values
  const rem = cents - dollars * 100;
  const out = "$" + dollars + "." + (rem < 10 ? "0" + rem : rem);
  formatCache.set(cents, out); // grows forever
  return out;
}

export async function orderHistory(db: Db, customerId: string) {
  const orders = await db.ordersFor(customerId);
  const result = [];
  for (const o of orders) {
    const lines = await db.linesFor(o.id); // one query per order
    result.push({ id: o.id, total: formatCents(o.totalCents), itemCount: lines.reduce((n, l) => n + l.quantity, 0) });
  }
  return result;
}
```

El formateador ahora tiene tres bugs: no tiene separadores de miles, da una salida equivocada para los reembolsos como `-5` centavos (imprime `$0.0-5`) y tiene una caché que crece sin límite en un servidor de larga ejecución. Y la página no es más rápida, porque dar formato a 200 números toma microsegundos mientras que el ciclo emite 201 consultas secuenciales a la base de datos, el [Problema de consultas N+1](../problema-de-consultas-n-1/). Un vistazo de diez minutos a una traza lo habría mostrado.

## Solución refactorizada

Escribe primero la versión clara, mide a dónde se va el tiempo y optimiza solo la parte a la que apuntan las mediciones. Luego conserva la medición, como un benchmark o una métrica de producción, para que la optimización siga justificada.

```typescript
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatCents = (cents: number): string => usd.format(cents / 100);

interface BatchDb extends Db {
  lineCountsFor(orderIds: string[]): Promise<Map<string, number>>; // one GROUP BY query
}

async function timed<T>(label: string, work: () => Promise<T>, record: (label: string, ms: number) => void): Promise<T> {
  const start = performance.now();
  try {
    return await work();
  } finally {
    record(label, performance.now() - start);
  }
}

export async function orderHistory(db: BatchDb, customerId: string, record: (label: string, ms: number) => void) {
  const orders = await timed("orders.query", () => db.ordersFor(customerId), record);
  const counts = await timed("lines.query", () => db.lineCountsFor(orders.map((o) => o.id)), record);
  return orders.map((o) => ({
    id: o.id,
    total: formatCents(o.totalCents),
    itemCount: counts.get(o.id) ?? 0,
  }));
}

// Usage: in production, record feeds a histogram; here it logs.
const fakeDb: BatchDb = {
  ordersFor: async () => [{ id: "A-1", customerId: "c-1", placedAt: new Date(), totalCents: -5 }],
  linesFor: async () => [],
  lineCountsFor: async (ids) => new Map(ids.map((id) => [id, 3])),
};
orderHistory(fakeDb, "c-1", (label, ms) => console.log(`${label} ${ms.toFixed(1)}ms`)).then((rows) => console.log(rows));
```

El formateador ahora es una línea, correcta para los negativos, los separadores y las configuraciones regionales, y todavía demasiado rápida para importar en esta página. La corrección real es la consulta por lotes: dos viajes de ida y vuelta en lugar de 201. Los hooks de medición de tiempo se quedan en su lugar, así que si la página vuelve a hacerse lenta, los datos dicen dónde.

Un método de trabajo para el rendimiento:

1. **Fija una meta.** "La página de historial de pedidos responde en menos de 300 ms en el percentil 95" es algo que puedes probar. "Rápido" no lo es.
2. **Mide antes de cambiar nada.** Usa un [perfilador](https://en.wikipedia.org/wiki/Profiling_(computer_programming)), trazas distribuidas o [Métricas de aplicación](../métricas-de-aplicación/) con datos realistas.
3. **Corrige primero el mayor costo.** La [ley de Amdahl](https://en.wikipedia.org/wiki/Amdahl%27s_law) dice que acelerar una parte que toma el 1 por ciento del tiempo nunca puede ahorrar más del 1 por ciento.
4. **Prefiere las correcciones estructurales a los trucos.** Menos viajes de ida y vuelta, mejores índices, el algoritmo correcto o una caché en la capa correcta con [Caché lateral](../caché-lateral/) por lo general le ganan a las microoptimizaciones.
5. **Vuelve a medir,** y conserva un benchmark o una alerta para atrapar las regresiones.
6. **Deja claro el resto.** El código que no está en la ruta caliente se debería optimizar para quien lo lee.

## Cuándo usarlo

Optimizar pronto a veces es correcto, porque el "3% crítico" se conoce de antemano:

- **Complejidad algorítmica con entradas grandes conocidas.** Elegir un enfoque O(n log n) en lugar de O(n²) para un conjunto de datos que sabes que va a tener millones de registros es diseño, no optimización prematura.
- **Decisiones que son caras de revertir.** Los patrones de acceso a datos, la granularidad de las API, la disposición del almacenamiento y la topología de red son difíciles de cambiar después; pensar un poco pronto en el rendimiento es un seguro barato.
- **El rendimiento es el producto.** Los motores de videojuegos, los sistemas de trading, las bases de datos, los compiladores y los sistemas de control en tiempo real tienen requisitos de rendimiento desde el primer día, y los equipos ahí perfilan constantemente.
- **Límites estrictos de recursos.** Los dispositivos embebidos, los presupuestos de batería en móviles o los topes de costo en serverless hacen de la eficiencia un requisito funcional.
- **Rutas calientes conocidas de sistemas anteriores.** Si ya mediste la misma carga de trabajo antes, no estás adivinando.

## Cuándo no usarlo

- **Cuando no tienes medición.** Sin perfil, sin traza, sin benchmark: sin optimización.
- **Cuando el código no está en una ruta caliente.** La carga de configuración, las pantallas de administración y los scripts únicos rara vez merecen código ingenioso.
- **Cuando la optimización perjudica la corrección o la claridad** y la ganancia es pequeña o desconocida.
- **Cuando los requisitos siguen moviéndose.** Las estructuras optimizadas encarecen el cambio justo cuando el cambio es más probable.
- **Cuando existe una corrección estructural más simple.** Agrupa las consultas, agrega el índice o pon en caché la respuesta antes de ajustar el ciclo.

## Patrones relacionados

- [Mantenlo simple](../mantenlo-simple/): el valor predeterminado que viola este antipatrón; el código simple es más fácil de optimizar después, una vez que sabes dónde.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): construir para una carga que no tienes es un caso específico de construir lo que no necesitas.
- [Problema de consultas N+1](../problema-de-consultas-n-1/): un cuello de botella real y común que la microoptimización prematura pasa por alto.
- [Memoización](../memoización/) y [Caché lateral](../caché-lateral/): optimizaciones legítimas cuando las mediciones las justifican y se entiende la invalidación.
- [Chapado en oro](../chapado-en-oro/): agregar funcionalidades no solicitadas; la optimización prematura es agregar velocidad no solicitada. Ambos gastan esfuerzo en un valor que nadie pidió.
- [Métricas de aplicación](../métricas-de-aplicación/): las mediciones que convierten una suposición en una decisión.
- [Martillo de oro](../martillo-de-oro/): recurrir a una técnica de rendimiento favorita lo pida o no el problema.

## Referencias y lecturas adicionales

- Donald E. Knuth, "Structured Programming with go to Statements", *ACM Computing Surveys*, 6(4), 1974. La fuente de la cita de la "optimización prematura", en una discusión sobre cuándo importa la eficiencia. <https://doi.org/10.1145/356635.356640>
- Rob Pike, "Notes on Programming in C", 1989. Incluye sus reglas sobre medir antes de ajustar.
- Michael A. Jackson, *Principles of Program Design*, Academic Press, 1975. La fuente de las "reglas de la optimización".
- Jon Bentley, *Programming Pearls*, 2.ª edición, Addison-Wesley, 1999. Trabajo práctico de rendimiento guiado por la medición y por mejores algoritmos.
- Brendan Gregg, *Systems Performance: Enterprise and the Cloud*, 2.ª edición, Addison-Wesley, 2020. Metodologías para encontrar los cuellos de botella reales.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Habla de la refactorización y el rendimiento, y de por qué el código bien factorizado es más fácil de ajustar. <https://refactoring.com/>
- Wikipedia, "Program optimization". <https://en.wikipedia.org/wiki/Program_optimization>
- Wikipedia, "Amdahl's law". <https://en.wikipedia.org/wiki/Amdahl%27s_law>
