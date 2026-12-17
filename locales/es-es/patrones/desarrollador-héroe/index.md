---
title: Desarrollador héroe
slug: desarrollador-héroe
category: anti-patterns
kind: anti-pattern
summary: Un equipo depende de una persona que lo sabe todo y rescata cada crisis, así que el conocimiento, las decisiones y la entrega se embotellan en ella.
aliases:
  - Cultura del héroe
  - Lobo solitario
  - Punto único de conocimiento
  - Hero Developer
  - Hero culture
  - Lone wolf
  - Single point of knowledge
tags:
  - team-dynamics
  - knowledge-sharing
  - bus-factor
  - operations
related:
  - propiedad-colectiva-del-código
  - programación-en-pareja
  - programación-en-grupo
  - manual-de-operaciones
  - postmortem-sin-culpa
  - agregar-personas-a-un-proyecto-retrasado
  - marcha-de-la-muerte
  - gestión-de-hongos
---
# Desarrollador héroe

## Resumen

Un desarrollador héroe es la persona sin la cual un equipo no puede funcionar: la única que entiende el motor de facturación, a la que se llama en cada incidente serio y que en silencio reescribe cosas a las 2:00 para que salga la publicación. El equipo la elogia y se apoya en ella, y esa dependencia se convierte en una debilidad estructural. El trabajo hace fila detrás del héroe, el conocimiento se queda en una sola cabeza y el [factor autobús](https://en.wikipedia.org/wiki/Bus_factor) del equipo baja a uno. La corrección es repartir el conocimiento y la propiedad de forma deliberada, y dejar de premiar los rescates por encima de la prevención.

## También conocido como

Cultura del héroe, lobo solitario, punto único de conocimiento o «el problema de Brent», por Brent, el ingeniero sobrecargado de *[The Phoenix Project](https://en.wikipedia.org/wiki/The_Phoenix_Project)* de Gene Kim, Kevin Behr y George Spafford, cuya participación parece requerir cada cambio y cada caída. La medida relacionada se llama «factor autobús» o «factor camión»: el número de personas que tendrían que desaparecer antes de que un proyecto se detenga.

## Síntomas

- **Un solo nombre en cada ruta crítica.** Los tickets esperan a «cuando Sam tenga tiempo». Las líneas de tiempo de los incidentes muestran a la misma persona uniéndose a cada caída importante.
- **Historial de control de versiones concentrado.** En los módulos importantes, un solo autor escribió casi todo el código y revisa casi cada cambio.
- **Conocimiento tribal.** Los pasos de despliegue, las peculiaridades de producción y el significado de las constantes mágicas no están escritos; «solo pregúntale a Sam».
- **Las vacaciones se programan alrededor de las publicaciones.** O el héroe responde mensajes desde sus vacaciones, porque algo siempre se rompe.
- **Se celebran los rescates nocturnos.** Los informes de estado y las reuniones generales le agradecen al héroe por salvar el lanzamiento, y nadie pregunta por qué hubo que salvar el lanzamiento.
- **Los demás dejan de aprender.** Los desarrolladores junior evitan las áreas del héroe, y al héroe le resulta más rápido arreglar las cosas que explicarlas.

## Causas

- **Premiar el apagar incendios.** Las organizaciones notan los rescates dramáticos y rara vez notan el trabajo silencioso que previene los incendios. La gente responde a lo que se reconoce.
- **Velocidad por encima de la resiliencia.** Bajo la presión de una fecha límite, enviar cada problema difícil a la persona más rápida es óptimo a nivel local y frágil a nivel global.
- **Propiedad fuerte del código.** Cuando cada módulo «le pertenece» a una persona, nadie más lo revisa a fondo ni lo cambia con confianza.
- **Los propios incentivos del héroe.** Ser indispensable parece seguridad laboral y da estatus. Algunos héroes se aferran al conocimiento sin querer; unos cuantos lo hacen a propósito.
- **Falta documentación y automatización.** Si desplegar requiere doce pasos manuales que solo una persona conoce, esa persona es el sistema de despliegue.
- **Falta de personal e interrupciones.** Un héroe al que siempre interrumpen nunca tiene tiempo de enseñar, lo que lo mantiene interrumpido.

## Consecuencias

- **Un cuello de botella en el rendimiento.** El trabajo que necesita al héroe espera en una fila. En *The Phoenix Project*, el trabajo que pasa por Brent es una razón central por la que la organización de TI no puede entregar.
- **Fragilidad.** Una enfermedad, una dimisión o unas vacaciones pueden detener la entrega o prolongar las caídas.
- **Agotamiento.** Las interrupciones, los llamados de guardia y los rescates constantes agotan al héroe, y la salida que sigue es el riesgo que todos temían.
- **Deuda de diseño oculta.** Los sistemas construidos y mantenidos por una sola persona reflejan el modelo mental de una sola persona, a menudo sin documentar e inconsistente con el resto de la base de código.
- **Crecimiento del equipo atrofiado.** Los demás nunca ganan la experiencia de gestionar problemas difíciles, así que la dependencia se profundiza con el tiempo.
- **Estimaciones sesgadas.** Los planes suponen la velocidad del héroe; cuando el trabajo va a alguien más, lleva mucho más tiempo.

## Ejemplo

Aquí hay un script de despliegue de un equipo de pagos. Funciona, pero solo porque un ingeniero sabe cuándo y cómo usar sus salidas de emergencia.

```typescript
import { execSync } from "node:child_process";

// Ask Sam before running. Do NOT run on Fridays.
export function deploy(env: string, skipMigrations = false, force = false): void {
  if (env === "prod" && !force) {
    // Sam checks the ledger reconciliation dashboard by hand first.
    throw new Error("Check with Sam");
  }
  if (!skipMigrations) {
    execSync(`./migrate.sh ${env}`, { stdio: "inherit" });
  }
  // The 90-second sleep works around a cache warm-up race only Sam has debugged.
  execSync("sleep 90");
  execSync(`kubectl rollout restart deployment/payments -n ${env}`, { stdio: "inherit" });
  // If settlement-worker lags, Sam bumps BATCH_SIZE in the console and restarts it.
}
```

Cada comentario marca un conocimiento que vive en la cabeza de Sam: qué significa «revisa el panel», cuándo es seguro `skipMigrations`, por qué existe la pausa y qué hacer cuando el worker se atrasa. Cuando Sam estaba enfermo durante un incidente de liquidación, el ingeniero de guardia pasó cuatro horas leyendo el historial del chat para reconstruir esos pasos.

## Solución refactorizada

No arreglas esto quitando al héroe. Lo arreglas convirtiendo el conocimiento del héroe en una práctica compartida, verificada y repetible, y cambiando lo que premia la organización. En *The Phoenix Project*, el cambio de rumbo empieza cuando se protege a Brent de las interrupciones y se recoge su conocimiento para que otros puedan hacer el trabajo.

1. **Mide la concentración.** Revisa los datos de autoría y de revisión, el historial de guardias y a quién se etiqueta en los canales de incidentes.
2. **Codifica el conocimiento en el código.** Reemplaza las verificaciones de «pregúntale a Sam» con precondiciones automatizadas que se explican solas.
3. **Escribe un [Manual de operaciones](../manual-de-operaciones/)** para los pasos humanos que queden, y haz que alguien que no sea el héroe lo siga.
4. **Trabajad en pareja y en grupo en las áreas del héroe.** La [Programación en pareja](../programación-en-pareja/) y la [Programación en grupo](../programación-en-grupo/) transfieren conocimiento tácito que la documentación no puede.
5. **Rotad las guardias y las revisiones.** El héroe pasa a ser revisor y coach, no quien responde primero.
6. **Adoptad la [Propiedad colectiva del código](../propiedad-colectiva-del-código/).** Cualquiera del equipo puede cambiar cualquier módulo, con revisión.
7. **Premiad la prevención.** Reconoced a la persona que automatizó el paso frágil, no solo a la que lo arregló a medianoche. Un [Postmortem sin culpa](../postmortem-sin-culpa/) ayuda a cambiar la historia de «quién nos salvó» a «por qué necesitábamos que nos salvaran».

El script de despliegue, después de unas semanas de programar en pareja con Sam:

```typescript
interface PreflightCheck { name: string; run(env: string): Promise<{ ok: boolean; detail: string }> }
interface Deployer { migrate(env: string): Promise<void>; waitForCacheWarm(env: string): Promise<void>; rollout(env: string): Promise<void> }

const runbook = "https://wiki.example.com/runbooks/payments-deploy";

export async function deploy(env: "staging" | "prod", checks: PreflightCheck[], deployer: Deployer): Promise<void> {
  for (const check of checks) {
    const result = await check.run(env);
    if (!result.ok) {
      throw new Error(`Preflight "${check.name}" failed: ${result.detail}. See ${runbook}#${check.name}`);
    }
  }
  await deployer.migrate(env);           // migrations are backward compatible, so always safe to run
  await deployer.waitForCacheWarm(env);  // polls the readiness endpoint instead of sleeping 90 seconds
  await deployer.rollout(env);
}

// What Sam used to check by eye, as code anyone can read and run.
export const ledgerReconciled = (fetchUnmatched: (env: string) => Promise<number>): PreflightCheck => ({
  name: "ledger-reconciled",
  async run(env) {
    const unmatched = await fetchUnmatched(env);
    return { ok: unmatched === 0, detail: `${unmatched} unmatched ledger entries` };
  },
});

export const noOpenSettlementBatch = (openBatches: (env: string) => Promise<string[]>): PreflightCheck => ({
  name: "no-open-settlement-batch",
  async run(env) {
    const open = await openBatches(env);
    return { ok: open.length === 0, detail: open.length ? `open batches: ${open.join(", ")}` : "none" };
  },
});

// Usage in the CI pipeline, run by whoever is on the release rotation.
await deploy("prod", [ledgerReconciled(async () => 0), noOpenSettlementBatch(async () => [])], {
  migrate: async (env) => console.log(`migrating ${env}`),
  waitForCacheWarm: async (env) => console.log(`cache warm in ${env}`),
  rollout: async (env) => console.log(`rolled out ${env}`),
});
```

Las verificaciones ahora dicen lo que Sam sabía, los fallos enlazan al manual de operaciones y la condición de carrera de la caché se gestiona consultando una señal de disponibilidad en lugar de una pausa mágica. El ajuste del worker de liquidación se convirtió en una regla de autoescalado más una entrada en el manual de operaciones. Sam sigue siendo quien mejor conoce el sistema, pero los despliegues ya no requieren a Sam, y el próximo incidente lo puede gestionar quien esté de guardia.

## Cuándo usarlo

Depender de un solo experto puede ser una elección razonable y temporal cuando:

- **El equipo es muy pequeño**, como una startup incipiente con dos ingenieros, donde la especialización es inevitable. Incluso entonces, pon por escrito los procedimientos críticos.
- **Una emergencia genuina necesita ya a la persona más calificada.** Deja que el experto lidere el incidente, con una segunda persona acompañando y tomando notas.
- **El trabajo es de vida corta y aislado**, como una migración única o un prototipo que se va a desechar, así que el conocimiento no necesita sobrevivir a la tarea.
- **Traes a un especialista de forma deliberada** (un experto en criptografía o en bases de datos) para un encargo acotado, con la transferencia de conocimiento como parte del entregable.

## Cuándo no usarlo

- **Cuando el sistema es crítico para el negocio y de larga vida.** Un factor autobús de uno en pagos, autenticación o pipelines de datos es un riesgo operativo.
- **Cuando a la misma persona la siguen llamando en las guardias.** Ese es un problema de personal y de diseño, no una fortaleza personal.
- **Cuando el trabajo hace fila detrás de una sola persona.** El rendimiento del equipo queda limitado por un solo calendario.
- **Cuando el héroe muestra señales de agotamiento** o ha mencionado que se quiere ir.
- **Cuando la incorporación es lenta porque «solo Sam sabe».** Cada persona contratada paga el coste.

## Patrones relacionados

- [Propiedad colectiva del código](../propiedad-colectiva-del-código/): la práctica que contrarresta directamente la propiedad de una sola persona.
- [Programación en pareja](../programación-en-pareja/) y [Programación en grupo](../programación-en-grupo/): las formas más eficaces de transferir el conocimiento tácito.
- [Manual de operaciones](../manual-de-operaciones/): convierte el saber operativo en pasos que cualquiera puede seguir.
- [Postmortem sin culpa](../postmortem-sin-culpa/): mueve la atención de la recuperación heroica a las causas sistémicas.
- [Agregar personas a un proyecto retrasado](../agregar-personas-a-un-proyecto-retrasado/): las personas recién llegadas a un proyecto retrasado se apoyan con más fuerza en el héroe, lo que profundiza el cuello de botella.
- [Marcha de la muerte](../marcha-de-la-muerte/): la cultura del héroe a menudo aparece dentro de los proyectos de marcha de la muerte y los mantiene andando más allá de lo sensato.
- [Gestión de hongos](../gestión-de-hongos/): mantener a la gente desinformada por diseño; la cultura del héroe produce un desequilibrio de información parecido por accidente.

## Referencias y lecturas adicionales

- Gene Kim, Kevin Behr y George Spafford, *The Phoenix Project: A Novel About IT, DevOps, and Helping Your Business Win*, IT Revolution Press, 2013. La historia de Brent, el ingeniero indispensable. <https://itrevolution.com/product/the-phoenix-project/>
- Gene Kim, Jez Humble, Patrick Debois y John Willis, *The DevOps Handbook*, IT Revolution Press, 2016. Sobre repartir el conocimiento, automatizar el trabajo repetitivo y reducir la dependencia de las personas individuales.
- Wikipedia, «Bus factor». <https://en.wikipedia.org/wiki/Bus_factor>
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; 2.ª edición con Cynthia Andres, 2004. Introduce la propiedad colectiva del código y la programación en pareja como prácticas de equipo.
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly Media, 2016. Capítulos sobre el trabajo repetitivo y la carga de las guardias. <https://sre.google/sre-book/eliminating-toil/>
- Matthew Skelton y Manuel Pais, *Team Topologies*, IT Revolution, 2019. Sobre la carga cognitiva de los equipos y cómo diseñar los equipos para que el trabajo no se canalice a través de personas individuales. <https://teamtopologies.com/book>
- Tom DeMarco y Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987. Sobre el ritmo sostenible y el coste de las culturas de horas extra.
