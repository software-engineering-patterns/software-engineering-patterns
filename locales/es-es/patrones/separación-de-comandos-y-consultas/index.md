---
title: Separación de comandos y consultas
slug: separación-de-comandos-y-consultas
category: principles
kind: principle
summary: Cada método debería o bien cambiar el estado y no devolver nada, o bien devolver un valor y no cambiar nada, nunca ambas cosas.
aliases:
  - CQS
  - Command-Query Separation
tags:
  - object-oriented-design
  - api-design
  - side-effects
  - design-by-contract
related:
  - separar-consulta-de-modificador
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - diseño-por-contrato
  - ordena-no-preguntes
  - función-pura
  - principio-de-la-mínima-sorpresa
  - clave-de-idempotencia
---
# Separación de comandos y consultas

## Resumen

La Separación de comandos y consultas (CQS, por sus siglas en inglés) divide cada método en uno de dos tipos. Un comando cambia el estado del sistema y no devuelve nada. Una consulta devuelve información y no tiene [efectos secundarios](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) observables. Cuando una API mantiene separados los dos, puedes llamar a cualquier consulta tantas veces como quieras, en cualquier orden, desde un depurador o una aserción, sin preocuparte de haber cambiado algo por mirarlo.

## Enunciado

La formulación de Bertrand Meyer es que las funciones no deberían producir efectos secundarios abstractos. La versión corta, que a menudo se cita de su obra y se repite mucho, es que hacer una pregunta no debería cambiar la respuesta.

En la práctica:

- **Las consultas** devuelven un valor y dejan sin cambios el estado observable.
- **Los comandos** cambian el estado y no devuelven ningún valor (`void` en TypeScript).
- Un método que hace ambas cosas es un «modificador con resultado» y normalmente debería dividirse.

## Origen

Meyer introdujo la CQS en *Object-Oriented Software Construction* (primera edición de 1988, segunda edición de 1997) como parte del diseño del lenguaje Eiffel y de su método. Está muy ligada a su [Diseño por contrato](../diseño-por-contrato/): las precondiciones, las postcondiciones y las invariantes de clase se escriben como expresiones booleanas que llaman a consultas. Si una consulta pudiera cambiar el estado, evaluar un contrato podría cambiar el comportamiento del programa que se verifica, y activar o desactivar la verificación de contratos cambiaría los resultados. Las consultas sin efectos secundarios hacen que los contratos sean seguros de evaluar.

Meyer fue cuidadoso con la palabra «abstractos». Una consulta puede cambiar el estado interno concreto, por ejemplo guardando en caché un valor calculado o registrando un recuento de accesos, siempre que ningún cliente pueda observar la diferencia a través de la interfaz pública de la clase. Lo que importa es el estado abstracto, el estado sobre el que un cliente puede razonar.

La idea se extendió mucho más allá de Eiffel. La breve entrada de 2005 del bliki de Martin Fowler se la presentó a muchas personas que desarrollan y señaló la excepción clásica, la operación `pop` de una pila. Su catálogo de refactorizaciones contiene [Separar consulta de modificador](../separar-consulta-de-modificador/), la forma mecánica de aplicar la CQS al código existente.

## Explicación

El valor de la CQS viene de lo que las consultas te permiten suponer.

**Las consultas son seguras de repetir.** Si `cart.total()` es una consulta verdadera, llamarla dos veces da la misma respuesta, y llamarla cero veces no cambia nada. Puedes llamarla en una línea de log, una plantilla, una aserción o una ventana de observación del depurador. Un método como `iterator.next()` rompe esto: agregar una línea de log que lo llama cambia el programa.

**Las consultas se pueden reordenar y guardar en caché.** El código que solo lee se puede reorganizar con libertad, memoizar o sacar de una ruta crítica. El código que mezcla lecturas con escrituras no, porque el orden de los efectos secundarios importa.

**Los comandos son visibles.** Cuando el estado cambia solo mediante métodos que devuelven `void`, cada cambio de estado en el código es una sentencia en su propia línea. No puedes esconder una mutación dentro de una condición `if` o de una interpolación de cadenas.

**El razonamiento se vuelve local.** Al leer `if (account.canWithdraw(amount)) account.withdraw(amount)`, sabes que la primera llamada no movió dinero. Esa certeza es lo que te permite leer el código rápido.

La CQS es un principio a nivel de método. Es fácil confundirla con la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) (CQRS), que Greg Young derivó de ella. La CQRS es un patrón arquitectónico que usa modelos separados, y a menudo almacenes de datos separados, para las escrituras y las lecturas. La CQS te pide dividir los métodos; la CQRS te pide dividir los modelos. Puedes seguir fielmente la CQS sin adoptar nunca la CQRS.

## Ejemplo

Un programa de fidelización otorga puntos por las compras y permite que los clientes los canjeen. Aquí hay una versión que mezcla comandos y consultas.

```typescript
class LoyaltyAccount {
  private points = 0;
  private history: { at: Date; delta: number; reason: string }[] = [];

  // Looks like a query, but it also expires old points as a side effect.
  getBalance(now = new Date()): number {
    this.expireOlderThan(new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000));
    return this.points;
  }

  // Changes state AND returns a value that callers use as a condition.
  redeem(amount: number): boolean {
    if (amount > this.points) return false;
    this.points -= amount;
    this.history.push({ at: new Date(), delta: -amount, reason: "redeem" });
    return true;
  }

  private expireOlderThan(cutoff: Date): void {
    /* removes old entries and reduces points */
  }
}
```

Aquí esperan dos errores. Un panel de soporte que llama a `getBalance()` para mostrar un número hace vencer puntos en silencio, así que si un cliente pierde puntos depende de si alguien miró. Y quien llama puede escribir `if (account.redeem(500) || account.redeem(250))`, enterrando una mutación en una condición donde quienes revisan pasan la vista de largo.

La versión con CQS divide cada método mezclado.

```typescript
interface LedgerEntry {
  readonly at: Date;
  readonly delta: number;
  readonly reason: "purchase" | "redeem" | "expiry";
}

class InsufficientPointsError extends Error {
  constructor(readonly requested: number, readonly available: number) {
    super(`Cannot redeem ${requested} points; ${available} available`);
    this.name = "InsufficientPointsError";
  }
}

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

class LoyaltyAccount {
  #entries: LedgerEntry[] = [];

  // Queries: return values, change nothing.
  balance(): number {
    return this.#entries.reduce((sum, e) => sum + e.delta, 0);
  }

  canRedeem(amount: number): boolean {
    return amount > 0 && amount <= this.balance();
  }

  // Redemptions and earlier expiries consume the oldest points first.
  expiringBefore(cutoff: Date): number {
    let earnedBeforeCutoff = 0;
    let alreadySpent = 0;
    for (const e of this.#entries) {
      if (e.delta > 0 && e.at < cutoff) earnedBeforeCutoff += e.delta;
      if (e.delta < 0) alreadySpent -= e.delta;
    }
    return Math.max(0, Math.min(earnedBeforeCutoff - alreadySpent, this.balance()));
  }

  entries(): readonly LedgerEntry[] {
    return [...this.#entries];
  }

  // Commands: change state, return nothing.
  earn(points: number, at: Date): void {
    if (!Number.isInteger(points) || points <= 0) throw new RangeError("points must be a positive integer");
    this.#entries.push({ at, delta: points, reason: "purchase" });
  }

  redeem(amount: number, at: Date): void {
    if (!this.canRedeem(amount)) throw new InsufficientPointsError(amount, this.balance());
    this.#entries.push({ at, delta: -amount, reason: "redeem" });
  }

  expire(now: Date): void {
    const amount = this.expiringBefore(new Date(now.getTime() - ONE_YEAR_MS));
    if (amount > 0) this.#entries.push({ at: now, delta: -amount, reason: "expiry" });
  }
}

// Usage: a nightly job expires points; the dashboard only reads.
const account = new LoyaltyAccount();
account.earn(800, new Date("2025-03-01"));
account.earn(300, new Date("2026-11-20"));

const today = new Date("2026-12-11");
account.expire(today);           // command, run by the scheduler; running it twice is harmless
console.log(account.balance());  // query: 300, and safe to call again

if (account.canRedeem(250)) {
  account.redeem(250, today);    // command, on its own line
}
```

El vencimiento ahora es un comando explícito que ejecuta un trabajo programado, así que mirar el saldo nunca lo cambia. El fallo de un canje se señala con una excepción que lleva los detalles, y la consulta `canRedeem` permite que quienes llaman verifiquen primero. El libro de movimientos también se volvió de solo anexar, lo que hace auditable la historia.

## Cuándo usarlo

- Al diseñar la interfaz pública de un objeto de dominio, un servicio o una biblioteca.
- En cualquier consulta que podría llamarse desde logs, plantillas, aserciones, contratos o un depurador.
- En código que quieres probar fácilmente: puedes hacer aserciones sobre las consultas sin configurar mocks para los efectos secundarios.
- En las API donde quienes llaman pueden reintentar o guardar en caché las lecturas, como los manejadores HTTP `GET`, que la especificación de HTTP define como métodos seguros.
- En bases de código donde quienes revisan necesitan detectar rápido cada cambio de estado.

## Cuándo no usarlo

- En las operaciones atómicas sobre estado compartido, donde verificar y actuar deben ocurrir juntos: `compareAndSet`, `Map.prototype.delete` que devuelve si la clave existía, `queue.poll()` o `INSERT ... RETURNING id`. Dividirlas reintroduce condiciones de carrera.
- En los comandos que crean algo y deben devolver su identificador generado, cuando quien llama no puede elegir razonablemente el identificador.
- En los builders fluidos y las [Interfaces fluidas](../interfaz-fluida/) que devuelven `this` para encadenar; cambian deliberadamente la CQS por legibilidad.
- En las operaciones de pilas e iteradores como `pop` y `next`, donde la forma combinada es la interfaz esperada e idiomática.
- En las llamadas remotas donde un viaje de ida y vuelta para el comando y otro para la consulta duplicarían la latencia.

## Cómo aplicar el principio

1. **Nombra según el tipo.** Las consultas reciben nombres de sustantivo o de pregunta (`balance`, `isOverdue`, `canRedeem`). Los comandos reciben verbos (`redeem`, `expire`, `ship`).
2. **Haz que los comandos devuelvan `void` por defecto.** Si un comando necesita informar de un fallo, lanza una excepción o, en las bases de código que evitan las excepciones, devuelve un tipo de resultado y documéntalo como el desenlace del comando.
3. **Busca escrituras ocultas en las consultas.** La limpieza perezosa, el vencimiento automático, los contadores y las marcas de tiempo de «último acceso» dentro de los getters son los sospechosos habituales. Muévelos a comandos explícitos.
4. **Divide los métodos mezclados** con [Separar consulta de modificador](../separar-consulta-de-modificador/): crea la consulta, haz que el original la llame y luego cambia a quienes llaman para que usen la consulta más el comando.
5. **Deja que quienes llaman elijan los identificadores** donde puedas. Si el cliente genera un ID de pedido o una [Clave de idempotencia](../clave-de-idempotencia/), el comando de creación ya no necesita devolver nada, y los reintentos se vuelven seguros.

## Mal uso y límites

La CQS trata del estado observable. Una consulta que llena una caché, escribe un log de depuración o registra una métrica no la viola, porque quienes llaman no pueden ver la diferencia. Tratar cada escritura interna como una violación lleva a código incómodo sin ningún beneficio.

El error opuesto es dividir operaciones que deben ser atómicas. «Verificar y luego actuar» en dos llamadas es una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition) clásica en cuanto más de un hilo o proceso comparte el objeto. En el ejemplo, una cuenta en memoria con un solo hilo está bien; una cuenta respaldada por una base de datos pondría la verificación y la escritura en una sola transacción, o usaría una actualización condicional.

La concurrencia también cambia lo que significa «consulta». Con actualizaciones concurrentes, dos llamadas a `balance()` pueden devolver legítimamente valores distintos. La CQS garantiza que tu consulta no causó la diferencia, no que nada más la causó.

Por último, la CQS estricta encaja con cierta incomodidad con [Ordena, no preguntes](../ordena-no-preguntes/), que fomenta comandos que devuelven un resultado. Devolver una descripción de lo que hizo un comando, en lugar de estado sin relación, es un punto medio pragmático.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las consultas son seguras de llamar en cualquier lugar, repetir y guardar en caché | Algunas operaciones son naturalmente atómicas y deben combinar ambas cosas |
| Los cambios de estado son explícitos y fáciles de encontrar en la revisión | Puede obligar a dos llamadas (verificar, luego actuar) donde bastaría una |
| Los contratos y las aserciones pueden llamar a las consultas con seguridad | Los comandos necesitan otro canal (excepciones, resultados) para informar de fallos |
| Simplifica las pruebas y el razonamiento sobre el código | Crear entidades a menudo necesita un identificador devuelto |
| Fomenta nombrar los métodos con claridad según su intención | Las API fluidas y al estilo de los iteradores la rompen deliberadamente |

La tensión central está entre la previsibilidad y la atomicidad. La CQS hace predecible el código al garantizar que leer nunca escribe, pero algunas escrituras solo tienen sentido combinadas con una lectura en un solo paso indivisible. Sigue la CQS por defecto y trata cada excepción como una decisión deliberada y documentada: nómbrala con claridad (`pop`, `takeNext`, `insertReturningId`) para que quienes llaman sepan que tienen un comando en las manos.

## Patrones relacionados

- [Separar consulta de modificador](../separar-consulta-de-modificador/): la refactorización que aplica la CQS a un método existente.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): el patrón arquitectónico derivado de la CQS, que divide modelos completos en lugar de métodos.
- [Diseño por contrato](../diseño-por-contrato/): el método de Meyer, que se apoya en consultas sin efectos secundarios dentro de las aserciones.
- [Ordena, no preguntes](../ordena-no-preguntes/): mueve las decisiones hacia los objetos; complementario, con una pequeña tensión sobre los valores de retorno de los comandos.
- [Función pura](../función-pura/): la versión de la programación funcional de una consulta, sin ningún efecto secundario.
- [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/): un getter que cambia el estado es una de las cosas más sorprendentes que puede hacer una API.
- [Clave de idempotencia](../clave-de-idempotencia/): permite que quienes llaman aporten los identificadores para que los comandos de creación no necesiten devolverlos.

## Referencias y lecturas adicionales

- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997.
- Martin Fowler, «CommandQuerySeparation», martinfowler.com, 2005. <https://martinfowler.com/bliki/CommandQuerySeparation.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Separate Query from Modifier».
- Wikipedia, «Command-query separation». <https://en.wikipedia.org/wiki/Command%E2%80%93query_separation>
- Greg Young, «CQRS Documents», 2010.
- Martin Fowler, «CQRS», martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
- R. Fielding, M. Nottingham y J. Reschke (editores), RFC 9110, «HTTP Semantics», 2022, sección 9.2.1, «Safe Methods». <https://www.rfc-editor.org/rfc/rfc9110>
- Eiffel Software, «Eiffel documentation». <https://www.eiffel.org/documentation>
