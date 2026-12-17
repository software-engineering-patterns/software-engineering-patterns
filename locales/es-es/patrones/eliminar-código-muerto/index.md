---
title: Eliminar código muerto
slug: eliminar-código-muerto
category: refactorings
kind: refactoring
summary: Borra el código que nunca puede ejecutarse o cuyos resultados nunca se usan, y confía en que el control de versiones lo recuerde.
aliases:
  - Borrar código muerto
  - Remove Dead Code
  - Delete Dead Code
tags:
  - refactoring
  - dead-code
  - maintainability
  - tooling
related:
  - código-muerto
  - generalidad-especulativa
  - flujo-de-lava
  - interruptor-de-funcionalidades
  - no-vas-a-necesitarlo
  - ancla-de-barco
  - comentarios
  - eliminar-argumento-bandera
---
# Eliminar código muerto

## Resumen

Eliminar código muerto borra funciones, clases, ramas, parámetros, exports y bloques comentados que nunca se ejecutan o cuyos resultados nunca se usan. Es la [refactorización](https://en.wikipedia.org/wiki/Code_refactoring) más simple de describir y una de las más difíciles de hacer con confianza, porque demostrar que el código está muerto requiere más cuidado que borrarlo. Martin Fowler le da una entrada corta en la segunda edición de *Refactoring* con un mensaje directo: si el código no se usa, bórralo, porque el control de versiones guarda una copia si alguna vez la necesitas de vuelta.

## Motivación

El código muerto cuesta dinero cada día que se queda. Quienes leen tienen que averiguar si importa antes de poder ignorarlo. Los resultados de búsqueda se llenan de llamadas y definiciones que no llevan a ninguna parte. Las refactorizaciones y las actualizaciones tienen que mantenerlo compilando. Puede que las pruebas todavía lo cubran, así que la suite tarda más y alguien sigue corrigiendo pruebas de un comportamiento al que ningún cliente puede llegar. Los escáneres de seguridad marcan vulnerabilidades en dependencias que solo usa el código muerto. Y a veces el código muerto vuelve a la vida por accidente, lo que es mucho peor que cualquiera de las anteriores.

El ejemplo más conocido de ese último riesgo es el incidente de Knight Capital de agosto de 2012. Una antigua lógica de trading llamada Power Peg llevaba años sin usarse pero seguía desplegada. Una nueva versión reutilizó el indicador que antes la activaba, y uno de ocho servidores no recibió el código nuevo. Cuando se activó el indicador, ese servidor ejecutó la lógica dormida, y la firma perdió más de 400 millones de dólares estadounidenses en unos 45 minutos. Haber quitado el código antiguo años antes habría hecho inofensivo el indicador reutilizado.

La gente conserva código muerto por razones comprensibles: «quizá lo volvamos a necesitar», «no estoy seguro de que de verdad no se use», «documenta cómo lo hacíamos antes». La respuesta de Fowler a la primera y a la tercera es el control de versiones. Git recuerda cada línea que borraste, con el commit que la borró y la razón en su mensaje. Si te preocupa volver a encontrarlo, menciona el nombre de la función eliminada en el mensaje del commit para que una búsqueda en el log la encuentre. El código comentado es el caso más claro: no puede ejecutarse, no se refactoriza junto con lo que lo rodea, y se pudre rápido hasta convertirse en algo que no compilaría si lo descomentaras. Bórralo.

La segunda razón, la incertidumbre, es el trabajo real de esta refactorización. Ahí es donde va la mayor parte de la mecánica de abajo.

Esta entrada trata del acto de quitar. La entrada [Código muerto](../código-muerto/) describe el olor: cómo reconocerlo y por qué se acumula. A mayor escala, el mismo problema aparece como el antipatrón [Flujo de lava](../flujo-de-lava/), donde nadie se atreve a quitar código endurecido y sin documentar, y como un [Ancla de barco](../ancla-de-barco/), un componente que se conserva sin ningún uso. El código escrito para un futuro que nunca llegó es [Generalidad especulativa](../generalidad-especulativa/); quitarlo suele ser la misma operación.

## Mecánica

1. **Encuentra candidatos con herramientas.** Deja que el compilador y los linters hagan la primera pasada. En TypeScript, activa `noUnusedLocals` y `noUnusedParameters` en `tsconfig.json`, y deja `allowUnreachableCode` sin definir o en `false` para que se señalen las sentencias inalcanzables. Las reglas `no-unused-vars` y `no-unreachable` de ESLint cubren un terreno parecido. Los exports, archivos y dependencias de paquetes sin usar en todo un proyecto necesitan una herramienta a nivel de proyecto como Knip. Los informes de cobertura de pruebas señalan el código al que tus pruebas nunca llegan, lo que es una pista, no una prueba.
2. **Revisa si el código se puede referenciar desde fuera del código que puedes ver.** Las funciones exportadas de una biblioteca publicada, los endpoints HTTP públicos, los gestores de mensajes, los trabajos programados, los puntos de entrada serverless nombrados en la configuración de despliegue y cualquier cosa que se busque por cadena (tokens de inyección de dependencias, `handlers[eventType]`, nombres de plantillas, reflexión) pueden tener llamadores que ninguna búsqueda estática va a encontrar. Busca en la configuración, en el código de infraestructura y en otros repositorios además del código fuente.
3. **Cuando la evidencia estática no basta, reúne evidencia en tiempo de ejecución.** Añade una línea de log o una métrica al camino que sospechas muerto y despliégala. Si nada lo ha tocado después de un periodo que cubra tus ciclos de negocio (trabajos de fin de mes, informes anuales, tipos de cliente poco comunes), tienes buena evidencia. A esta técnica a veces se le llama lápida (tombstone).
4. **Borra el código.** Bórralo completo, incluidas sus pruebas, sus entradas de configuración, su indicador de funcionalidad y cualquier dependencia que solo él usaba. No lo comentes.
5. **Ejecuta las pruebas y el build.** Ahora el compilador va a señalar cualquier cosa que todavía hiciera referencia al código borrado. Cada informe es o un llamador vivo que se te pasó (detente y reconsidera) o más código muerto que quitar (sigue).
6. **Haz commit con un mensaje que nombre lo que se quitó y por qué crees que estaba muerto.** Esto lo hace localizable en el historial y le da tu razonamiento a la siguiente persona.
7. **Repite.** Quitar una función muerta a menudo deja muertos también sus helpers privados. El compilador te lo va a mostrar; sigue hasta que paren las advertencias.

Para una biblioteca publicada o una API pública, quitar es un cambio incompatible aunque creas que nadie llama al código. Márcalo primero como obsoleto, con la etiqueta JSDoc `@deprecated` en TypeScript para que los editores lo muestren tachado, anuncia la eliminación y bórralo en la siguiente versión mayor de acuerdo con el [Versionado semántico](../versionado-semántico/).

## Ejemplo

Un módulo de pagos ha pasado por algunas migraciones. Esta es la parte relevante:

```typescript
import { legacyGatewayClient } from "./legacy-gateway";
import { gatewayClient, type ChargeResult } from "./gateway";
import { flags } from "./flags";

export interface ChargeRequest {
  customerId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  idempotencyKey: string;
}

export async function charge(request: ChargeRequest, retries = 0): Promise<ChargeResult> {
  if (flags.isEnabled("use-new-gateway")) {
    return gatewayClient.charge(request);
  }
  // Old path, kept until the migration is complete.
  return legacyGatewayClient.charge({
    customer: request.customerId,
    amount: request.amountCents / 100,
    currency: request.currency,
  });
}

export function formatAmountForLegacy(cents: number): string {
  return (cents / 100).toFixed(2);
}

export async function refund(chargeId: string, amountCents: number): Promise<void> {
  if (amountCents <= 0) {
    throw new RangeError("Refund amount must be positive");
    console.warn("ignored non-positive refund", chargeId);
  }
  // const fee = Math.round(amountCents * 0.029) + 30;
  // await legacyGatewayClient.refundFee(chargeId, fee);
  await gatewayClient.refund(chargeId, amountCents);
}
```

Aquí hay cinco tipos de código muerto:

- El `console.warn` después de `throw` es inalcanzable. TypeScript lo marca con el diagnóstico 7027, «Unreachable code detected» (se detectó código inalcanzable), que se convierte en un error de compilación cuando `allowUnreachableCode` es `false`.
- El cálculo de comisiones comentado no puede ejecutarse en absoluto.
- El parámetro `retries` nunca se lee. `noUnusedParameters` lo señala.
- `formatAmountForLegacy` se exporta, así que el compilador no se queja. Una búsqueda en todo el proyecto no encuentra quién lo importe, y Knip lo señala como un export sin usar.
- La rama heredada en `charge` está muerta solo en la práctica: el indicador `use-new-gateway` lleva dos meses activado para el 100 % del tráfico. Ninguna herramienta te puede decir esto. Tu sistema de indicadores sí puede, si sigue el patrón [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): revisa el estado del indicador en cada entorno, y después revisa las métricas de evaluación del indicador para confirmar que la rama desactivada no se ha tomado.

Antes de borrar la función exportada y el camino heredado, busca llamadores que una búsqueda no encontraría. ¿Se llama a `charge` con un argumento `retries` desde otro paquete del monorepo? ¿Algún script o notebook importa `formatAmountForLegacy`? Aquí la respuesta es no, así que borra todo, en commits pequeños, ejecutando las pruebas después de cada uno:

```typescript
import { gatewayClient, type ChargeResult } from "./gateway";

export interface ChargeRequest {
  customerId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  idempotencyKey: string;
}

export async function charge(request: ChargeRequest): Promise<ChargeResult> {
  return gatewayClient.charge(request);
}

export async function refund(chargeId: string, amountCents: number): Promise<void> {
  if (amountCents <= 0) {
    throw new RangeError("Refund amount must be positive");
  }
  await gatewayClient.refund(chargeId, amountCents);
}

// Usage
const result = await charge({
  customerId: "cus_4821",
  amountCents: 12_500,
  currency: "USD",
  idempotencyKey: "order-7731-charge",
});
```

El trabajo de seguimiento importa tanto como la edición. El módulo `./legacy-gateway` ya no tiene quién lo importe, así que bórralo junto con sus pruebas. Su dependencia de cliente HTTP ahora está sin usar en `package.json`, así que quítala también. Borra el indicador `use-new-gateway` del servicio de indicadores para que no se pueda reutilizar por accidente, que es justo el error detrás de la pérdida de Knight Capital. El mensaje del commit dice algo como «Remove legacy payment gateway path; use-new-gateway has been on in all environments since March and the off branch shows zero evaluations.»

Ahora `charge` es una función que solo delega. Si conservarla o no es una decisión aparte: le da al resto del código un único punto de entrada estable para los pagos, lo que vale la pena conservar. Integrarla sería otra refactorización con otro motivo.

## Cuándo usarlo

- **Cuando el compilador o el linter señalan locales, parámetros, imports o código inalcanzable sin usar.** Quitarlos casi no cuesta nada y las herramientas ya demostraron que están muertos.
- **Cuando encuentras código comentado.** Bórralo. El control de versiones es el archivo.
- **Cuando un indicador de funcionalidad lleva suficiente tiempo completamente activado (o desactivado) en todas partes como para confiar.** Quita la rama muerta y el indicador juntos, como parte del ciclo de vida planificado del indicador.
- **Cuando una migración está completa.** La implementación antigua, su adaptador, sus pruebas y sus dependencias se van en cuanto el camino nuevo atendió todo el tráfico.
- **Cuando estás a punto de refactorizar o actualizar código y parte de él no se usa.** Borrar primero significa menos código que cambiar.
- **Cuando una dependencia sin usar carga un coste de seguridad o de actualización.** Quitar el código muerto que la importa quita la dependencia y sus informes de vulnerabilidades.

## Cuándo no usarlo

- **Cuando solo tienes evidencia estática de un código al que se llega por nombre en tiempo de ejecución.** Los gestores registrados por cadena, la reflexión, los sistemas de plugins, las convenciones de frameworks (un archivo en `pages/` o `routes/`) y los puntos de entrada dirigidos por configuración parecen muertos para una búsqueda pero no lo están. Reúne primero evidencia en tiempo de ejecución.
- **Cuando el código es parte de una API publicada.** Llamadores externos que no puedes ver pueden depender de él. Márcalo como obsoleto, anúncialo y quítalo en una versión mayor en lugar de borrarlo de golpe.
- **Cuando el código no se usa hoy pero está previsto para el siguiente paso pequeño del trabajo que estás haciendo.** Una función escrita esta mañana para el endpoint que vas a conectar esta tarde es trabajo en curso, no código muerto. Esta excepción es estrecha: «quizá lo necesitemos algún día» no califica, y aplica [No vas a necesitarlo](../no-vas-a-necesitarlo/).
- **Cuando el camino gestiona eventos raros pero reales.** Los procedimientos de recuperación ante desastres, la lógica de años bisiestos, los trabajos por lotes de fin de año y los gestores de errores de fallos que no has visto recientemente pueden mostrar cero visitas en un mes de telemetría y aun así ser esenciales. Haz que la ventana de observación coincida con el ciclo de negocio, y pregúntales a las personas dueñas del proceso.
- **Cuando el código «muerto» es una alternativa de seguridad detrás de un interruptor de apagado.** Un camino antiguo que se conserva a propósito para que operaciones pueda volver a él durante un incidente está vivo por diseño. Documéntalo como tal, y pruébalo, o va a estar muerto en otro sentido cuando lo necesites.
- **Cuando la regulación exige conservar un comportamiento específico.** Algunos sistemas financieros, médicos y legales tienen que conservar la capacidad de reproducir cálculos antiguos. Conserva ese código, claramente etiquetado, en lugar de depender del historial de versiones.

## Patrones relacionados

- [Código muerto](../código-muerto/): el olor de código que quita esta refactorización.
- [Generalidad especulativa](../generalidad-especulativa/): ganchos y abstracciones sin usar construidos para un futuro que no llegó; quitarlos es la misma operación.
- [Flujo de lava](../flujo-de-lava/): el antipatrón donde el código muerto y medio muerto se endurece porque nadie se atreve a borrarlo.
- [Ancla de barco](../ancla-de-barco/): un componente o biblioteca que se conserva sin ningún uso actual.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): cada interruptor crea una rama que queda muerta en cuanto el interruptor se asienta; planifica su eliminación.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el principio que argumenta en contra de conservar código para un uso futuro hipotético.
- [Comentarios](../comentarios/): el código comentado es la forma más común de código muerto que las herramientas ignoran.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/): en cuanto uno de los valores de un parámetro booleano nunca se pasa, su rama está muerta.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 8, «Moving Features», incluye Remove Dead Code. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Remove Dead Code», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/removeDeadCode.html>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Trata el código muerto como un olor y da ejercicios para quitarlo.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. «Dead Code» es una de las pequeñas limpiezas que recomienda hacer antes de un cambio de comportamiento.
- Documentación de TypeScript, referencia de TSConfig para `noUnusedLocals`, `noUnusedParameters` y `allowUnreachableCode`. <https://www.typescriptlang.org/tsconfig/>
- Documentación de ESLint, regla «no-unreachable». <https://eslint.org/docs/latest/rules/no-unreachable>
- Documentación de Knip, una herramienta para encontrar archivos, exports y dependencias sin usar en proyectos de JavaScript y TypeScript. <https://knip.dev>
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. Habla de los ciclos de vida de los interruptores y de quitarlos en cuanto cumplieron su propósito. <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, «Knight Capital Group», incluido el incidente de trading de agosto de 2012. <https://en.wikipedia.org/wiki/Knight_Capital_Group>
- Wikipedia, «Dead code». <https://en.wikipedia.org/wiki/Dead_code>
