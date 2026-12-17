---
title: Nanoservicios
slug: nanoservicios
category: anti-patterns
kind: anti-pattern
summary: Los servicios se dividen de forma tan fina que el costo de correr, llamar y coordinar cada uno supera el trabajo útil que hace.
aliases:
  - Nano-servicios
  - Una función por servicio
  - Nanoservices
  - Nano-services
  - Function-per-service
tags:
  - microservices
  - distributed-systems
  - service-granularity
  - architecture
related:
  - arquitectura-de-microservicios
  - monolito-distribuido
  - descomposición-por-capacidad-de-negocio
  - descomposición-por-subdominio
  - monolito-modular
  - contexto-delimitado
  - e-s-conversadora
  - base-de-datos-por-servicio
---
# Nanoservicios

## Resumen

Los nanoservicios son servicios cortados tan pequeños que cada uno casi no hace nada por sí solo. Una sola operación de negocio, como ponerle precio a un carrito, se abre en abanico a través de una docena de saltos de red, cada uno con su propio pipeline de despliegue, su monitoreo y su rotación de guardia. Arnon Rotem-Gal-Oz, quien le puso nombre al antipatrón en 2014, lo definió con precisión: «A nanoservice is a service whose overhead (communications, maintenance, and so on) outweighs its utility» (un nanoservicio es un servicio cuya carga, comunicaciones, mantenimiento y demás, supera su utilidad). El sistema paga todos los costos de una arquitectura distribuida y obtiene muy poco de la independencia que se suponía que la justificaba.

## También conocido como

Nano-servicios, una función por servicio, o simplemente «microservicios llevados demasiado lejos». Los equipos también describen el resultado como un zoológico de servicios o un diagrama de estrella de la muerte, por los densos grafos de dependencias que algunas organizaciones grandes han publicado de sus propios conjuntos de servicios.

## Síntomas

- **Servicios con nombres de funciones, no de capacidades.** `tax-rate-service`, `currency-format-service`, `validate-email-service`, `calculate-discount-service`. Cada uno podría ser una sola función exportada, y en algunos casos literalmente lo es, envuelta en un servidor HTTP.
- **Una solicitud, muchos saltos.** Una sola acción de una persona usuaria atraviesa cinco, diez o veinte servicios en secuencia. Las vistas de [Rastreo distribuido](../rastreo-distribuido/) parecen escaleras.
- **Servicios que siempre cambian juntos.** Una regla de descuento nueva necesita publicaciones coordinadas de los servicios de descuentos, precios y carrito. Nadie despliega uno de ellos solo.
- **La infraestructura empequeñece a la lógica.** El Dockerfile, el chart de Helm, el pipeline de CI, los dashboards y las reglas de alerta de un servicio son más largos que su código de negocio.
- **API conversadoras y de grano fino.** Los llamadores recorren los artículos y hacen una llamada remota por artículo, el antipatrón de [E/S conversadora](../e-s-conversadora/) a nivel de arquitectura.
- **La propiedad es débil o no existe.** Hay más servicios que ingenieros, así que muchos servicios no tienen un dueño real, solo un nombre en una hoja de cálculo.
- **Presupuestos de latencia consumidos por la plomería.** La serialización, los handshakes de TLS (Transport Layer Security), los sidecars de la malla de servicios y los reintentos toman más tiempo que el cálculo.

## Causas

- **Tratar «micro» como una meta de tamaño.** La palabra invita a una carrera hacia abajo. Los equipos equiparan más pequeño con mejor y miden el éxito por la cantidad de servicios o por las líneas de código por servicio, en lugar de preguntar si un servicio corresponde a una capacidad de negocio coherente.
- **Descomponer por capa técnica o por verbo.** Dividir según funciones («validar», «calcular», «dar formato») en lugar de según cada [Contexto delimitado](../contexto-delimitado/) produce servicios que comparten un solo modelo y no pueden cambiar de forma independiente.
- **Copiar la forma de las empresas grandes.** Una organización con cincuenta ingenieros adopta la distribución de un servicio por cada equipo de dos que funcionó en una empresa con miles, sin la inversión en plataforma que la hacía costeable. Esta es la [Programación de culto al cargo](../programación-de-culto-al-cargo/) a escala de arquitectura.
- **Plataformas de despliegue baratas.** Las plataformas de funciones como servicio y las plantillas de Kubernetes hacen que un servicio nuevo sea cuestión de unos minutos, así que el costo marginal de uno más parece cero. El costo de operación llega después.
- **Entender mal la reutilización.** «La validación de correos se usa en tres lugares, así que debería ser un servicio». La lógica compartida es mucho más barata de compartir como biblioteca que como dependencia de red.
- **Fronteras organizacionales trazadas demasiado pequeñas.** Siguiendo la [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law), los equipos muy pequeños o la propiedad individual tienden a producir servicios muy pequeños.

## Consecuencias

- **Cada llamada puede fallar.** Cada salto está sujeto a las [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing): la red no es confiable, la latencia no es cero y el ancho de banda no es infinito. Lo que antes era una llamada a una función ahora necesita tiempos de espera, reintentos y un [Interruptor automático](../interruptor-automático/).
- **Latencia y disponibilidad que se acumulan.** Si diez servicios deben responder todos, y cada uno tiene un 99.9 por ciento de disponibilidad, la cadena tiene más o menos un 99.0 por ciento. La latencia se suma de la misma forma, y la latencia de cola se suma peor.
- **La consistencia se vuelve un problema distribuido.** Los datos que van juntos están repartidos entre servicios, así que las actualizaciones que eran una sola transacción de base de datos ahora necesitan una [Saga](../saga/) o aceptan la inconsistencia.
- **El costo operativo escala con la cantidad de servicios.** Cada servicio necesita compilaciones, despliegues, secretos, dashboards, alertas, actualizaciones de dependencias y parches de seguridad. Fowler llama a esto la [prima de los microservicios](https://martinfowler.com/bliki/MicroservicePremium.html); los nanoservicios la pagan muchas veces a cambio de poco.
- **El cambio se vuelve más difícil, no más fácil.** Como las piezas no son independientes, una sola funcionalidad toca varios repositorios y necesita una publicación coreografiada, que es el rasgo que define a un [Monolito distribuido](../monolito-distribuido/).
- **La depuración abarca toda la flota.** Reproducir un bug puede requerir correr quince servicios de forma local, así que los desarrolladores prueban contra entornos compartidos y se enteran tarde de las roturas.

## Ejemplo

Una tienda en línea le pone precio a un carrito de compras. Cada paso del cálculo vive en su propio servicio, porque cada paso «es una preocupación separada».

```typescript
interface CartLine { sku: string; quantity: number }
interface PricedCart { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number; display: string }

async function call<T>(service: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`http://${service}.internal${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(500),
  });
  if (!res.ok) throw new Error(`${service} ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function priceCart(customerId: string, region: string, lines: CartLine[]): Promise<PricedCart> {
  // One remote call per line, just to read a price.
  const prices = await Promise.all(
    lines.map((l) => call<{ unitPriceCents: number }>("unit-price-service", "/price", { sku: l.sku })),
  );

  const { subtotalCents } = await call<{ subtotalCents: number }>("subtotal-service", "/sum", {
    lines: lines.map((l, i) => ({ quantity: l.quantity, unitPriceCents: prices[i].unitPriceCents })),
  });
  const { tier } = await call<{ tier: "standard" | "gold" }>("loyalty-tier-service", "/tier", { customerId });
  const { discountCents } = await call<{ discountCents: number }>("discount-service", "/discount", { subtotalCents, tier });
  const { rate } = await call<{ rate: number }>("tax-rate-service", "/rate", { region });
  const { taxCents } = await call<{ taxCents: number }>("tax-amount-service", "/apply", { amountCents: subtotalCents - discountCents, rate });
  const totalCents = subtotalCents - discountCents + taxCents;
  const { display } = await call<{ display: string }>("currency-format-service", "/format", { cents: totalCents, currency: "USD" });

  return { subtotalCents, discountCents, taxCents, totalCents, display };
}
```

Un carrito con ocho líneas hace catorce llamadas de red, seis de ellas en estricta secuencia. Si cualquiera de los siete servicios se está desplegando, está lento o está mal configurado, el checkout falla. Agregar una regla de «compra dos, llévate uno gratis» significa cambiar los servicios de subtotal, descuento y posiblemente el de precio unitario al unísono, porque la regla necesita las cantidades y los precios juntos. Y `tax-amount-service` es una multiplicación detrás de un balanceador de carga: su meta de disponibilidad, sus alertas y sus actualizaciones de dependencias cuestan tiempo de ingeniería real por una línea de aritmética.

## Solución refactorizada

Une los servicios que comparten un modelo y cambian juntos en un solo servicio alineado con una capacidad de negocio, aquí «precios», y conserva los pasos como módulos ordinarios dentro de él. Traza las fronteras de los servicios con [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/) o con [Descomposición por subdominio](../descomposición-por-subdominio/), no por verbo. Los ayudantes compartidos como el formato de monedas se vuelven una biblioteca.

```typescript
// pricing/rules.ts: pure functions, tested without any network.
export type Tier = "standard" | "gold";
export interface PricedLine { sku: string; quantity: number; unitPriceCents: number }

export const subtotal = (lines: PricedLine[]): number =>
  lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

export function discount(subtotalCents: number, tier: Tier): number {
  const loyalty = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const volume = subtotalCents > 10_000 ? 500 : 0;
  return loyalty + volume;
}

export const tax = (amountCents: number, rate: number): number => Math.round(amountCents * rate);

// pricing/service.ts: the one pricing service owns its data and its rules.
export interface PricingStore {
  unitPrices(skus: string[]): Promise<Map<string, number>>;
  taxRate(region: string): Promise<number>;
}
export interface CustomerDirectory { tier(customerId: string): Promise<Tier> }

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export class PricingService {
  constructor(private readonly store: PricingStore, private readonly customers: CustomerDirectory) {}

  async priceCart(customerId: string, region: string, lines: { sku: string; quantity: number }[]) {
    const [prices, rate, tier] = await Promise.all([
      this.store.unitPrices(lines.map((l) => l.sku)), // one batched query
      this.store.taxRate(region),
      this.customers.tier(customerId), // the only remote call: a different capability
    ]);
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new Error(`Unknown SKU ${l.sku}`);
      return { ...l, unitPriceCents };
    });
    const subtotalCents = subtotal(priced);
    const discountCents = discount(subtotalCents, tier);
    const taxCents = tax(subtotalCents - discountCents, rate);
    const totalCents = subtotalCents - discountCents + taxCents;
    return { subtotalCents, discountCents, taxCents, totalCents, display: usd.format(totalCents / 100) };
  }
}

// Usage
const pricing = new PricingService(
  {
    unitPrices: async (skus) => new Map(skus.map((s) => [s, 1_500])),
    taxRate: async () => 0.0725,
  },
  { tier: async () => "gold" },
);
pricing.priceCart("cust-42", "US-CA", [{ sku: "MUG-01", quantity: 4 }]).then((p) => console.log(p.display));
```

Las catorce llamadas se vuelven un solo viaje de ida y vuelta a la base de datos y una llamada remota a la capacidad de clientes, que de verdad le pertenece a otro equipo. Una regla de promoción nueva es un cambio a una sola función, cubierto por pruebas unitarias rápidas y entregado en un solo despliegue. Precios sigue siendo un servicio que se despliega de forma independiente, así que conservas los beneficios de la [Arquitectura de microservicios](../arquitectura-de-microservicios/) donde importan: propiedad separada, escalamiento separado y un almacén de datos separado según [Base de datos por servicio](../base-de-datos-por-servicio/).

Para llegar ahí desde un conjunto existente de nanoservicios:

1. **Mapea el acoplamiento de cambios.** Revisa el historial del control de versiones y las notas de publicación en busca de servicios que por lo general se despliegan juntos. Esos son candidatos a unirse.
2. **Mapea el acoplamiento en tiempo de ejecución.** Usa las trazas para encontrar servicios que siempre llama en secuencia el mismo llamador y nunca nadie más.
3. **Une detrás de la API existente.** Mueve el código de los servicios pequeños al servicio destino como módulos, conserva un tiempo los endpoints viejos como reenvíos delgados y redirige a los llamadores.
4. **Retira los cascarones.** Una vez que el tráfico a los endpoints viejos baje a cero, borra sus pipelines, dashboards y alertas. Los ahorros son reales solo cuando la infraestructura también desaparece.
5. **Convierte los ayudantes genéricos en bibliotecas.** El formato, la validación y utilidades puras similares se entregan como paquetes versionados.

Si no tienes claro dónde van las fronteras, un [Monolito modular](../monolito-modular/) con fronteras de módulos impuestas te permite descubrirlas de forma barata antes de pagar por saltos de red.

## Cuándo usarlo

Los servicios muy pequeños de vez en cuando son una elección sólida y deliberada:

- **Pegamento de verdad independiente y guiado por eventos.** Una función que cambia el tamaño de las imágenes subidas o reenvía cargas útiles de webhooks, sin un modelo compartido y sin llamadores síncronos, puede ser un solo desplegable diminuto sin arrastrar a otros.
- **Necesidades de ejecución radicalmente distintas.** Una pieza pequeña que necesita una GPU, una licencia especial, una zona de seguridad aislada o un perfil de escalamiento distinto puede justificar su propio proceso aunque su código sea corto.
- **Aislar dependencias riesgosas.** Envolver una biblioteca nativa propensa a caerse o un plugin no confiable en su propio servicio pequeño contiene sus fallas.
- **Una plataforma fuerte vuelve despreciable la carga.** Si tu organización ya tiene herramientas maduras y automatizadas de aprovisionamiento, observabilidad y propiedad, el tamaño de equilibrio de un servicio es menor. Aun así, no es cero.

## Cuándo no usarlo

- **Cuando las piezas comparten un modelo de dominio.** Si dos servicios intercambian las mismas entidades y cambian juntos, son un solo servicio partido a la mitad.
- **Cuando las llamadas son síncronas y secuenciales.** La latencia y la probabilidad de falla se acumulan con cada salto en la ruta de la solicitud.
- **Cuando tienes más servicios que personas que sean sus dueñas.** Los servicios sin dueño se pudren, y sus dependencias se quedan sin parches.
- **Cuando el dominio es nuevo o sigue cambiando.** Las fronteras trazadas demasiado pronto y demasiado pequeñas son caras de mover, como sostiene Fowler en [MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html).
- **Cuando la «reutilización» es la única razón.** Comparte una biblioteca, no un endpoint de red.

## Patrones relacionados

- [Arquitectura de microservicios](../arquitectura-de-microservicios/): el estilo que los nanoservicios rebasan; los buenos microservicios tienen un tamaño pensado alrededor de las capacidades de negocio.
- [Monolito distribuido](../monolito-distribuido/): el destino común de los nanoservicios, donde muchos desplegables todavía se deben publicar juntos. Los nanoservicios tratan de servicios demasiado pequeños; un monolito distribuido trata de servicios demasiado acoplados, y los dos a menudo coinciden.
- [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/) y [Descomposición por subdominio](../descomposición-por-subdominio/): las estrategias de descomposición que producen servicios de tamaño sensato.
- [Contexto delimitado](../contexto-delimitado/): la frontera del diseño guiado por el dominio con la que un servicio por lo general debería coincidir o a la que debería contener.
- [Monolito modular](../monolito-modular/): una alternativa de menor costo que conserva las fronteras sin saltos de red.
- [E/S conversadora](../e-s-conversadora/): el antipatrón de rendimiento que los servicios de grano fino casi siempre producen.
- [Base de datos por servicio](../base-de-datos-por-servicio/): una buena regla que se vuelve dolorosa cuando los servicios son demasiado pequeños para ser dueños de datos significativos.

## Referencias y lecturas adicionales

- Arnon Rotem-Gal-Oz, «Services, Microservices, Nanoservices: oh my!», publicación de blog, marzo de 2014. El origen del término y su definición. <https://arnon.me/2014/03/services-microservices-nanoservices/>
- Arnon Rotem-Gal-Oz, *SOA Patterns*, Manning, 2012. Patrones y antipatrones de diseño de servicios de la época de la arquitectura orientada a servicios.
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, «MicroservicePremium», martinfowler.com, 2015. <https://martinfowler.com/bliki/MicroservicePremium.html>
- Martin Fowler, «MonolithFirst», martinfowler.com, 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly Media, 2021. Habla del tamaño de los servicios, del acoplamiento y de cuándo no dividir.
- Neal Ford, Mark Richards, Pramod Sadalage y Zhamak Dehghani, *Software Architecture: The Hard Parts*, O'Reilly Media, 2021. Cubre los factores que desintegran e integran la granularidad para elegir el tamaño de los servicios.
- Chris Richardson, «Pattern: Decompose by business capability», microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- Wikipedia, «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Wikipedia, «Microservices». <https://en.wikipedia.org/wiki/Microservices>
