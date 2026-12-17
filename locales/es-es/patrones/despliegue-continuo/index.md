---
title: Despliegue continuo
slug: despliegue-continuo
category: devops
kind: pattern
summary: Cada cambio que pasa el pipeline automatizado llega a producción de forma automática, sin un paso de entrega humano, protegido por monitorización y reversión automática.
aliases:
  - Continuous Deployment
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - entrega-continua
  - pipeline-de-despliegue
  - lanzamiento-canario
  - interruptor-de-funcionalidades
  - desarrollo-basado-en-el-tronco
  - prueba-de-humo
  - objetivo-de-nivel-de-servicio
  - despliegue-gradual
---
# Despliegue continuo

## Resumen

El despliegue continuo lleva la [Entrega continua](../entrega-continua/) un paso más allá: no hay una decisión manual de entrega. Cada commit que pasa el [Pipeline de despliegue](../pipeline-de-despliegue/) automatizado se despliega a producción por sí solo, típicamente entre unos minutos y una hora después de fusionarse. La monitorización de producción, el despliegue progresivo y la reversión automática reemplazan la compuerta humana.

## Intención

Acortar el tiempo entre un cambio fusionado y la retroalimentación de personas usuarias reales al mínimo que permite la automatización, mantener cada cambio en producción lo más pequeño posible y eliminar la cola de trabajo terminado pero sin entregar, confiando en la verificación automatizada en lugar de la aprobación humana.

## Problema

Imagina un equipo que opera una aplicación de entrega de comida y que ya practica la entrega continua. Cada build en verde está listo para entregarse, y una entrega lleva un clic. Aun así, en la práctica el botón se pulsa dos veces por semana, por quien esté de guardia, después de una mirada rápida a la lista de cambios. Entre una pulsación y otra se acumulan de 30 a 60 cambios.

La compuerta humana añade poca seguridad. La persona que pulsa el botón no puede revisar a fondo 40 cambios, así que la aprobación se convierte en un ritual. Lo que sí añade es retraso y tamaño de lote: cuando una entrega del martes causa un pico de checkouts fallidos, el equipo tiene que bisecar 40 cambios de ocho personas, algunas de las cuales ya pasaron a otro trabajo y perdieron el contexto. Una corrección de una línea para una errata en la página del restaurante espera tres días para llegar a las personas usuarias sin otra razón más que la siguiente entrega es el jueves.

Timothy Fitz describió esta dinámica en IMVU en 2009: una vez que tus pruebas automatizadas y tu monitorización de producción son lo bastante buenas como para que una persona no añada nada en la compuerta, el efecto principal de la compuerta es hacer cada entrega más grande y más lenta.

## Contexto y fuerzas

- **El tamaño del lote determina el riesgo.** Un cambio por despliegue hace obvias la causa y el efecto; cuarenta no.
- **La aprobación humana de lotes grandes es superficial.** La gente no puede revisar a fondo lo que no escribió, así que la compuerta a menudo da una sensación de seguridad más que seguridad.
- **Las pruebas automatizadas nunca detectan todo.** Algunos fallos solo aparecen con tráfico real, datos reales y escala real.
- **Producción puede verificar.** Las métricas, los logs y el [Monitorización sintética](../monitorización-sintética/) pueden detectar regresiones rápido si mides las cosas correctas.
- **Algunos cambios necesitan a una persona de todos modos**, como las funcionalidades que marketing debe anunciar, la revisión legal o la comunicación con los clientes.
- **El coste de un mal despliegue varía.** Un botón roto en una página web no es lo mismo que un libro contable corrupto o un dispositivo médico inseguro.
- **La reversión debe ser barata** para que el despliegue automático sea seguro.

## Solución

Quita el paso manual de entrega e invierte el esfuerzo que requería en salvaguardas automatizadas que se ejecutan antes y después de cada despliegue.

- **Despliega cada commit en verde.** Cuando el pipeline pasa, el despliegue empieza de forma automática. Nadie pulsa un botón.
- **Mantén pequeños los cambios.** El [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/) y la integración frecuente significan que cada despliegue contiene uno o unos cuantos commits.
- **Separa desplegar de lanzar.** El código que no está listo para las personas usuarias sale apagado detrás de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/). El despliegue es continuo; el lanzamiento de las funcionalidades sigue siendo una decisión aparte y deliberada, que a menudo toma el equipo de producto.
- **Despliega de forma progresiva.** Despliega primero a una rebanada pequeña, como un [Lanzamiento canario](../lanzamiento-canario/), y amplía solo si la salud sigue buena. Un [Despliegue gradual](../despliegue-gradual/) es lo mínimo.
- **Verifica automáticamente después de desplegar.** Ejecuta [Pruebas de humo](../prueba-de-humo/) contra la versión nueva y compara las tasas de error y la latencia con la versión anterior, usando objetivos como un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/).
- **Revierte automáticamente** cuando falla la verificación, y detén los despliegues siguientes hasta que una persona lo revise.
- **Ofrece un freno.** Un interruptor de congelamiento de despliegues permite que la gente pause el flujo durante un incidente o un evento de negocio sensible.

Los participantes son:

- **Pipeline de despliegue**: produce un artefacto verificado por cada commit.
- **Controlador de despliegue**: toma los artefactos en verde, los despliega de forma progresiva y decide promover o revertir.
- **Señales de salud**: tasa de error, latencia, saturación y métricas de negocio como los pedidos completados.
- **Mecanismo de reversión**: devuelve rápido al artefacto anterior, lo que requiere cambios de datos compatibles hacia atrás.
- **Interruptor de congelamiento**: un alto de la automatización que controla operaciones.
- **Interruptores de funcionalidades**: controlan lo que ven las personas usuarias, independientemente de lo que está desplegado.

## Estructura

```mermaid
flowchart LR
    Merge[Merge to mainline] --> Pipeline[Deployment pipeline]
    Pipeline -->|fail| Stop[Stop the line]
    Pipeline -->|pass| Freeze{Deploy freeze on?}
    Freeze -->|yes| Hold[Hold until lifted]
    Freeze -->|no| Canary[Deploy to canary slice]
    Canary --> Verify{Healthy compared with baseline?}
    Verify -->|yes| Full[Roll out to all instances]
    Verify -->|no| Rollback[Automatic rollback and alert]
```

La única diferencia con la estructura de la entrega continua es que el rombo de «el negocio decide» desaparece, reemplazado por verificaciones automatizadas después del despliegue. Un cambio fusionado fluye directo por el pipeline hacia una rebanada canaria. El controlador de despliegue compara la salud del canario con la línea base y promueve el cambio a todas las instancias, o lo revierte y llama a una persona. Un interruptor de congelamiento puede detener el flujo, pero lo predeterminado es entregar.

## Ejemplo

Este controlador de despliegue en TypeScript se ejecuta después de que el pipeline publica un artefacto en verde. Despliega a una rebanada canaria, vigila la salud durante una ventana fija, la compara con la versión estable y promueve o revierte. Las llamadas a la infraestructura están detrás de interfaces pequeñas, así que la lógica de decisión es fácil de probar.

```typescript
// deploy-controller/controller.ts
interface Artifact {
  version: string;
  imageDigest: string;
  commitSha: string;
}

interface HealthSnapshot {
  requests: number;
  errorRate: number;     // 0..1
  p99LatencyMs: number;
  checkoutSuccessRate: number; // business signal, 0..1
}

interface Platform {
  deployCanary(artifact: Artifact, trafficPercent: number): Promise<void>;
  promote(artifact: Artifact): Promise<void>;
  rollbackCanary(): Promise<void>;
  health(slice: "canary" | "stable", windowSeconds: number): Promise<HealthSnapshot>;
}

interface Controls {
  isDeployFrozen(): Promise<boolean>;
  notify(message: string): Promise<void>;
}

interface Policy {
  canaryTrafficPercent: number;
  observationSeconds: number;
  checkIntervalSeconds: number;
  minRequests: number;
  maxErrorRateIncrease: number;     // absolute, for example 0.005
  maxLatencyRatio: number;          // canary p99 / stable p99
  maxCheckoutSuccessDrop: number;   // absolute, for example 0.01
}

export type Verdict = { healthy: true } | { healthy: false; reason: string };

export function judge(canary: HealthSnapshot, stable: HealthSnapshot, policy: Policy): Verdict {
  if (canary.requests < policy.minRequests) return { healthy: true }; // not enough data yet to judge
  if (canary.errorRate - stable.errorRate > policy.maxErrorRateIncrease) {
    return { healthy: false, reason: `error rate ${canary.errorRate.toFixed(4)} vs ${stable.errorRate.toFixed(4)}` };
  }
  if (canary.p99LatencyMs > stable.p99LatencyMs * policy.maxLatencyRatio) {
    return { healthy: false, reason: `p99 ${canary.p99LatencyMs} ms vs ${stable.p99LatencyMs} ms` };
  }
  if (stable.checkoutSuccessRate - canary.checkoutSuccessRate > policy.maxCheckoutSuccessDrop) {
    return { healthy: false, reason: "checkout success rate dropped" };
  }
  return { healthy: true };
}

const sleep = (seconds: number) => new Promise((r) => setTimeout(r, seconds * 1000));

export async function deployContinuously(
  artifact: Artifact,
  platform: Platform,
  controls: Controls,
  policy: Policy,
): Promise<"deployed" | "rolled-back" | "held"> {
  if (await controls.isDeployFrozen()) {
    await controls.notify(`Deploy of ${artifact.version} held: freeze is on.`);
    return "held";
  }

  await platform.deployCanary(artifact, policy.canaryTrafficPercent);
  const checks = Math.ceil(policy.observationSeconds / policy.checkIntervalSeconds);

  for (let i = 0; i < checks; i++) {
    await sleep(policy.checkIntervalSeconds);
    const [canary, stable] = await Promise.all([
      platform.health("canary", policy.checkIntervalSeconds),
      platform.health("stable", policy.checkIntervalSeconds),
    ]);
    const verdict = judge(canary, stable, policy);
    if (!verdict.healthy) {
      await platform.rollbackCanary();
      await controls.notify(
        `Rolled back ${artifact.version} (${artifact.commitSha.slice(0, 8)}): ${verdict.reason}. Deploys paused for review.`,
      );
      return "rolled-back";
    }
  }

  await platform.promote(artifact);
  await controls.notify(`Deployed ${artifact.version} to all instances.`);
  return "deployed";
}
```

La última etapa del pipeline lo llama con una política conservadora. El controlador es código simple, así que puedes hacer pruebas unitarias de `judge` con instantáneas inventadas y ejecutar todo el flujo contra una `Platform` falsa.

```typescript
// deploy-controller/main.ts
import { deployContinuously } from "./controller.js";
import { kubernetesPlatform, slackAndFlagControls } from "./adapters.js";

const artifact = {
  version: process.env.BUILD_VERSION!,
  imageDigest: process.env.IMAGE_DIGEST!,
  commitSha: process.env.GIT_SHA!,
};

const outcome = await deployContinuously(artifact, kubernetesPlatform("orders-api"), slackAndFlagControls(), {
  canaryTrafficPercent: 5,
  observationSeconds: 600,
  checkIntervalSeconds: 60,
  minRequests: 500,
  maxErrorRateIncrease: 0.005,
  maxLatencyRatio: 1.25,
  maxCheckoutSuccessDrop: 0.01,
});

process.exitCode = outcome === "rolled-back" ? 1 : 0;
```

La señal de negocio importa. Muchas regresiones devuelven `200 OK` y aun así rompen el producto, así que una caída en los checkouts completados suele ser la primera alarma honesta.

## Cuándo usarlo

- Servicios web y APIs de backend que operas tú mismo, donde desplegar una versión nueva está bajo tu control y lleva minutos.
- Equipos con un pipeline fiable y rápido y una buena monitorización de producción, que encuentran que el paso manual de entrega se ha convertido en un mero trámite.
- Productos donde la retroalimentación rápida de personas usuarias reales importa más que coordinar las entregas con eventos externos.
- Cuando la reversión es barata y segura, porque los cambios de base de datos son compatibles hacia atrás y los artefactos se conservan.
- Cuando quieres el cambio más pequeño posible por despliegue para que los incidentes sean fáciles de atribuir.

## Cuándo no usarlo

- Software que las personas usuarias instalan y actualizan por su cuenta (aplicaciones móviles mediante tiendas de aplicaciones, aplicaciones de escritorio, firmware embebido). Puedes desplegar de forma continua a testers internos, pero el lanzamiento público tiene su propio ritmo.
- Sistemas donde un solo cambio malo puede causar daño irreversible, como los dispositivos médicos, el control de vuelo o algunos sistemas de liquidación financiera, a menos que la regulación y tu caso de seguridad permitan de forma explícita la entrega automatizada.
- Cuando la suite de pruebas o la monitorización son débiles. Sin una verificación automatizada fuerte, quitar la compuerta humana quita la única seguridad que tenías. Practica primero la entrega continua.
- Contratos o regulaciones que exigen una aprobación humana documentada de cada cambio en producción. La entrega continua con un paso de aprobación automatizado y auditable encaja mejor.
- Cuando los despliegues son disruptivos (tiempo fuera de servicio, sesiones perdidas, tormentas de precalentamiento de caché). Corrige el mecanismo de despliegue antes de desplegar con más frecuencia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los lotes más pequeños posibles, así que los incidentes apuntan a un solo cambio | Requiere pruebas automatizadas y una monitorización de producción muy sólidas |
| Sin cola de trabajo terminado pero sin entregar | Los bugs que se escapan llegan a personas usuarias reales sin una mirada humana |
| Quienes desarrollan ven su cambio en producción mientras el contexto está fresco | Cada cambio debe ser compatible hacia atrás con los datos y con la versión anterior |
| Quita la ceremonia de entrega y la guardia dedicada a entregar | Los lanzamientos de funcionalidades necesitan interruptores para seguir coordinados con el negocio |
| Obliga a invertir en reversión, observabilidad y resiliencia | Es más difícil cumplir con algunos regímenes de auditoría y de aprobación de cambios |

La tensión central está entre la confianza automatizada y el juicio humano. Una compuerta humana se siente segura, pero en la práctica es una verificación débil que hace los lotes más grandes. El despliegue continuo la quita y mueve el juicio hacia antes (a las pruebas, la revisión de código y los interruptores) y hacia después (a la monitorización y la reversión automática). Ese es un buen intercambio solo cuando esas verificaciones automatizadas son mejores que la mirada de la persona. Si no lo son, vas a entregar bugs más rápido, así que sé honesto sobre la calidad de tu red de seguridad antes de quitar la compuerta.

## Notas de implementación

- **Elige con cuidado las señales de salud.** La tasa de error y la latencia detectan las caídas. Las métricas de negocio (pedidos, inicios de sesión, pagos) detectan los fallos más sutiles. Compara con la versión estable que se ejecuta al mismo tiempo, no contra la de ayer.
- **Exige tráfico suficiente para juzgar.** Un canario que ha atendido 20 peticiones no demuestra nada. Fija un mínimo de peticiones y un tiempo mínimo de observación.
- **Haz una pausa después de una reversión automática.** Si sigues desplegando otros commits encima de una regresión, pierdes la atribución limpia que hace funcionar este patrón.
- **Haz que el interruptor de congelamiento sea fácil de encontrar** y registra quién lo usó. Los días festivos, los grandes eventos de ventas y los incidentes activos son razones típicas.
- **Mantén compatibles los cambios de base de datos.** Usa expandir y contraer, para que revertir la aplicación nunca se tope con un esquema que no puede leer.
- **Mantén legible el registro de cambios.** Enlaza cada despliegue con su commit, su pull request y su autor, para que cualquiera pueda ver qué está en vivo.
- **La revisión de código sigue importando**, y quizá más, porque ahora es la última mirada humana antes de producción.

## Usos conocidos

- IMVU, como lo describió Timothy Fitz en 2009, ejecutaba una suite de pruebas en todo un clúster en cada commit y desplegaba a producción los cambios que pasaban muchas veces al día.
- Etsy describió públicamente cómo desplegaba a producción docenas de veces al día con su herramienta Deployinator a principios de la década de 2010.
- La capa web de Facebook pasó a un modelo de envío casi continuo, descrito en «Rapid release at massive scale» (2017).
- Muchas empresas de software como servicio despliegan de forma automática cada pull request fusionado usando herramientas como Argo CD, Spinnaker o GitHub Actions combinadas con controladores de entrega progresiva como Argo Rollouts o Flagger.

## Patrones relacionados

- [Entrega continua](../entrega-continua/): el requisito previo; el despliegue continuo quita su decisión manual de entrega.
- [Pipeline de despliegue](../pipeline-de-despliegue/): da la verificación automatizada que cada commit debe pasar.
- [Lanzamiento canario](../lanzamiento-canario/): el despliegue progresivo habitual detrás del despliegue automático.
- [Despliegue gradual](../despliegue-gradual/): una forma más simple de reemplazar instancias poco a poco.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): desacopla el lanzamiento de funcionalidades del despliegue continuo.
- [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/): mantiene pequeño cada lote desplegado.
- [Prueba de humo](../prueba-de-humo/): una verificación rápida de los caminos críticos después del despliegue.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): define los umbrales de salud que disparan la reversión.

## Referencias y lecturas adicionales

- Timothy Fitz, «Continuous Deployment», 2009. <https://timothyfitz.com/2009/02/08/continuous-deployment/>
- Timothy Fitz, «Continuous Deployment at IMVU: Doing the impossible fifty times a day», 2009. <https://timothyfitz.com/2009/02/10/continuous-deployment-at-imvu-doing-the-impossible-fifty-times-a-day/>
- Jez Humble, «Continuous Delivery vs Continuous Deployment», continuousdelivery.com, 2010. <https://continuousdelivery.com/2010/08/continuous-delivery-vs-continuous-deployment/>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Eric Ries, *The Lean Startup*, Crown Business, 2011, que habla del despliegue continuo en IMVU.
- Chuck Rossi, «Rapid release at massive scale», Engineering at Meta, 2017. <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook*, O'Reilly, 2018, capítulo 16, «Canarying Releases». <https://sre.google/workbook/canarying-releases/>
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Wikipedia, «Continuous deployment». <https://en.wikipedia.org/wiki/Continuous_deployment>
