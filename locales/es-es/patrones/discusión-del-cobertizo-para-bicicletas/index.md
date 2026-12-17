---
title: Discusión del cobertizo para bicicletas
slug: discusión-del-cobertizo-para-bicicletas
category: anti-patterns
kind: anti-pattern
summary: Un grupo gasta su tiempo y energía en decisiones triviales y fáciles de entender mientras que las difíciles y de consecuencias reciben poco escrutinio.
aliases:
  - Ley de la trivialidad
  - Ley de la trivialidad de Parkinson
  - Efecto del cobertizo para bicicletas
  - Bikeshedding
  - Law of triviality
  - Parkinson's law of triviality
  - Bike-shed effect
tags:
  - decision-making
  - meetings
  - code-review
  - team-dynamics
related:
  - diseño-por-comité
  - parálisis-por-análisis
  - revisión-de-código
  - registro-de-decisiones-de-arquitectura
  - proceso-de-solicitud-de-comentarios
  - tiempo-acotado
  - convención-sobre-configuración
---
# Discusión del cobertizo para bicicletas

## Resumen

La discusión del cobertizo para bicicletas ocurre cuando un grupo dedica una parte desproporcionada de su atención a asuntos triviales porque todos los entienden, mientras que las decisiones complejas y caras pasan con poco debate porque pocas personas se sienten capaces de cuestionarlas. El nombre viene del ejemplo de C. Northcote Parkinson de un comité que aprueba un reactor nuclear en minutos y después discute largamente sobre los materiales de un cobertizo para bicicletas. En el software aparece como largos hilos sobre nombres, formato y colores junto a aprobaciones rápidas de modelos de datos, fronteras de seguridad y contratos con proveedores.

## También conocido como

La [ley de la trivialidad](https://en.wikipedia.org/wiki/Law_of_triviality) de Parkinson, el efecto del cobertizo para bicicletas o «pintar el cobertizo para bicicletas». La comunidad de software adoptó el término en buena medida a través del mensaje de 1999 de Poul-Henning Kamp a una lista de correo de FreeBSD, hoy preservado en bikeshed.org, que lo usó para explicar por qué un cambio diminuto atrajo una avalancha de respuestas. *Producing Open Source Software* de Karl Fogel lo popularizó todavía más para los proyectos de código abierto.

## Síntomas

- **Los comentarios de revisión se concentran en lo cosmético.** Un pull request que cambia el aislamiento de las transacciones recibe veinte comentarios, todos sobre nombres de variables y el orden de las importaciones.
- **La duración de la discusión es inversamente proporcional a lo que está en juego.** La reunión sobre el color del logo se alarga; la de la migración de la base de datos termina antes.
- **Muchos participantes en los temas fáciles, pocos en los difíciles.** Los hilos sobre el formato de un archivo de configuración atraen a todo el equipo, mientras que el documento de diseño del libro mayor de pagos tiene un solo revisor.
- **Decisiones reabiertas.** Preguntas como tabuladores contra espacios o `camelCase` contra `snake_case` para los campos de JSON (JavaScript Object Notation) vuelven cada pocos meses.
- **Aprobación por cansancio.** El punto de consecuencias se aprueba al final de una reunión larga porque la gente está cansada, no porque esté satisfecha.

## Causas

- **Todos pueden tener una opinión.** La intuición de Parkinson es que la gente contribuye donde entiende el tema. Un cobertizo para bicicletas está dentro de la experiencia de todos; un reactor no, así que la gente le cede la palabra a los expertos o se queda callada.
- **Querer que se note que contribuyes.** En las revisiones y las reuniones, la gente quiere aportar algo. Un comentario sobre un nombre es una contribución segura y visible.
- **Faltan valores predeterminados.** Cuando el equipo no tiene formateador, guía de estilo ni convención de nombres, cada elección cosmética está abierta a debate cada vez.
- **Nadie es dueño de la decisión.** Cuando nadie es responsable de cerrar un tema, la conversación sigue mientras alguien tenga una preferencia.
- **Los temas difíciles se presentan mal.** Un documento de diseño que esconde sus elecciones arriesgadas en el párrafo nueve no les da a los revisores nada concreto con qué involucrarse, así que se involucran con lo que pueden ver.
- **Poca seguridad psicológica.** Hacer una pregunta básica sobre el reactor parece arriesgado; criticar la pintura del cobertizo no.

## Consecuencias

- **El riesgo queda sin revisar.** Las decisiones que son caras de revertir reciben el menor escrutinio, que es lo contrario de lo que quieres.
- **Tiempo desperdiciado y entrega más lenta.** Los hilos largos sobre trivialidades retrasan las fusiones y las reuniones, y cada debate de estilo reabierto le cuesta a todo el equipo.
- **Agotamiento de quienes contribuyen.** Los autores que reciben docenas de detalles menores en cada cambio dejan de proponer mejoras, algo que quienes mantienen proyectos de código abierto llevan años denunciando.
- **Consenso superficial.** La gente cree que una decisión se revisó a fondo porque el hilo fue largo, cuando la parte larga trataba de otra cosa.
- **Deriva hacia el diseño por comité.** El debate grupal prolongado sobre los detalles empuja hacia el [Diseño por comité](../diseño-por-comité/), donde se da cabida a la preferencia de todos y el resultado es incoherente.

## Ejemplo

Aquí hay un pull request de un equipo que no tenía formateador ni guía de revisión. Cambiaba un flujo de reembolso de pedidos, y el hilo de revisión tenía este aspecto:

- 14 comentarios sobre nombres (`refundAmt` contra `refundAmountCents`), el orden de las importaciones y si usar `for...of` o `forEach`.
- 0 comentarios sobre el hecho de que el reembolso se emitía antes de bloquear la fila del pedido, así que dos solicitudes de reembolso concurrentes podían tener éxito las dos.

El código en revisión:

```typescript
interface Order { id: string; capturedCents: number; refundedCents: number }

export async function refundOrder(
  db: { getOrder(id: string): Promise<Order>; saveOrder(o: Order): Promise<void> },
  payments: { refund(orderId: string, cents: number): Promise<void> },
  orderId: string,
  refundAmt: number,
): Promise<void> {
  const order = await db.getOrder(orderId);
  if (order.refundedCents + refundAmt > order.capturedCents) {
    throw new Error("Refund exceeds captured amount");
  }
  await payments.refund(orderId, refundAmt); // money leaves before state is saved
  order.refundedCents += refundAmt;
  await db.saveOrder(order); // last write wins; concurrent refunds both pass the check
}
```

El bug era una condición de carrera clásica de leer, verificar y escribir, y se entregó. Cada revisor leyó el código; cada uno comentó sobre la parte de la que estaba seguro.

## Solución refactorizada

No puedes impedir que la gente tenga opiniones, pero puedes sacar de la discusión las decisiones triviales y dirigir la atención hacia las caras.

1. **Automatiza el cobertizo para bicicletas.** Elige una vez un formateador y una configuración de linter, guárdalos en el repositorio e imponlos en CI (integración continua). Entonces el formato deja de ser tema de revisión. Esto es [Convención sobre configuración](../convención-sobre-configuración/) aplicada al propio equipo.
2. **Haz que los cambios arriesgados se anuncien solos.** Pídeles a los autores que digan qué es lo difícil de un cambio, y haz que las herramientas marquen las áreas sensibles.
3. **Separa los comentarios bloqueantes de los no bloqueantes.** Muchos equipos le anteponen «nit:» a los comentarios cosméticos para que el autor los pueda ignorar con libertad.
4. **Dale a cada decisión un dueño y una fecha límite.** El [Tiempo acotado](../tiempo-acotado/) en una discusión, junto con nombrar a quién decide, termina debates que de otro modo seguirían para siempre.
5. **Registra las decisiones.** Un [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/) evita que el mismo debate vuelva a empezar, porque el razonamiento queda por escrito.

La corrección del equipo combinó un formateador con un pequeño ayudante de revisión que lee el diff y les dice a los revisores dónde mirar primero:

```typescript
interface ChangedFile { path: string; addedLines: string[] }
interface ReviewFocus { path: string; reasons: string[] }

const riskRules: { reason: string; test: (file: ChangedFile) => boolean }[] = [
  { reason: "touches money movement", test: (f) => /payments|refund|ledger/.test(f.path) },
  { reason: "changes a database migration", test: (f) => f.path.startsWith("migrations/") },
  { reason: "reads then writes shared state without a lock or transaction",
    test: (f) => f.addedLines.some((l) => /\bget\w*\(/.test(l)) &&
                 f.addedLines.some((l) => /\bsave\w*\(/.test(l)) &&
                 !f.addedLines.some((l) => /transaction|forUpdate|withLock/.test(l)) },
  { reason: "changes authentication or authorization", test: (f) => /auth|permission|session/.test(f.path) },
];

export function reviewFocus(files: ChangedFile[]): ReviewFocus[] {
  return files
    .map((file) => ({ path: file.path, reasons: riskRules.filter((r) => r.test(file)).map((r) => r.reason) }))
    .filter((focus) => focus.reasons.length > 0);
}

// Usage: posted as the first review comment by the CI job.
const focus = reviewFocus([
  { path: "src/payments/refund.ts", addedLines: ["const order = await db.getOrder(orderId);", "await db.saveOrder(order);"] },
  { path: "src/ui/RefundButton.tsx", addedLines: ["<Button variant=\"danger\">Refund</Button>"] },
]);
for (const f of focus) console.log(`Review first: ${f.path} (${f.reasons.join("; ")})`);
```

Las heurísticas son toscas, y está bien. Su trabajo es poner el reactor al principio del orden del día. Combinado con un formateador que hace inútiles los comentarios de estilo, los revisores dedicaron su atención a la ruta del reembolso, y la siguiente versión envolvió la verificación y la actualización en una transacción con un bloqueo de fila.

Para las reuniones aplica la misma idea: pon primero el punto de consecuencias, haz circular por adelantado una propuesta escrita breve (un [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/) funciona bien) y di de forma explícita qué partes están abiertas a discusión y cuáles ya están resueltas.

## Cuándo usarlo

Dedicar tiempo del grupo a una decisión pequeña y visible es razonable cuando:

- **La elección «trivial» está de cara a las personas usuarias y es difícil de cambiar después**, como el nombre de un campo de una API (interfaz de programación de aplicaciones) pública, un esquema de URL o una opción de línea de comandos. Los nombres en los contratos públicos no son cobertizos para bicicletas.
- **Estás construyendo confianza de forma deliberada** con un equipo nuevo, y una decisión de poco riesgo es una forma segura de que todos practiquen estar en desacuerdo.
- **El coste de la discusión de verdad es pequeño**, unos minutos, y tener a la gente alineada en la elección evita vueltas después.

## Cuándo no usarlo

- **Cuando una herramienta puede decidir.** El formato, el orden de las importaciones y las reglas de nombres a nivel de linter le pertenecen a la automatización.
- **Cuando hay una decisión de consecuencias esperando.** Nunca dejes que el punto fácil se coma el tiempo reservado para el difícil.
- **En la revisión de código de cambios arriesgados.** Los comentarios cosméticos se deberían marcar como opcionales u omitirse hasta que se respondan las preguntas de fondo.
- **Cuando el tema ya se decidió.** Señala el registro y sigue adelante a menos que haya información nueva.
- **Cuando una sola persona puede ser dueña.** Delega las decisiones pequeñas a un dueño y acepta su elección.

## Patrones relacionados

- [Diseño por comité](../diseño-por-comité/): lo que resulta cuando se debe satisfacer la preferencia de cada participante sobre cada detalle; la discusión del cobertizo para bicicletas es uno de sus motores.
- [Parálisis por análisis](../parálisis-por-análisis/): atascarse en las decisiones por demasiado análisis; la discusión del cobertizo es demasiada discusión sobre las decisiones equivocadas.
- [Revisión de código](../revisión-de-código/): la práctica que más se ve perjudicada por la discusión del cobertizo, y donde la automatización y las indicaciones de enfoque ayudan más.
- [Registro de decisiones de arquitectura](../registro-de-decisiones-de-arquitectura/): pone por escrito las decisiones para que no se reabran.
- [Proceso de solicitud de comentarios](../proceso-de-solicitud-de-comentarios/): estructura la revisión por escrito para que las preguntas difíciles sean explícitas.
- [Tiempo acotado](../tiempo-acotado/): pone un tope al tiempo que puede llevar cualquier tema.
- [Convención sobre configuración](../convención-sobre-configuración/): elimina categorías enteras de decisiones pequeñas al acordar valores predeterminados.

## Referencias y lecturas adicionales

- C. Northcote Parkinson, *Parkinson's Law, and Other Studies in Administration*, Houghton Mifflin, 1957. El ejemplo original del cobertizo para bicicletas y el reactor atómico. <https://en.wikipedia.org/wiki/Parkinson%27s_law>
- Wikipedia, «Law of triviality». <https://en.wikipedia.org/wiki/Law_of_triviality>
- Poul-Henning Kamp, «Why Should I Care What Color the Bikeshed Is?», mensaje a una lista de correo de FreeBSD, 1999. <https://bikeshed.org/>
- Karl Fogel, *Producing Open Source Software: How to Run a Successful Free Software Project*, O'Reilly Media, 2005; edición actualizada en línea. <https://producingoss.com/>
- Tom DeMarco y Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987. Sobre las reuniones, la dinámica de equipo y cómo proteger la atención.
- Michael Nygard, «Documenting Architecture Decisions», blog de Cognitect, 2011. La publicación que introdujo los registros de decisiones de arquitectura.
- Amy C. Edmondson, *The Fearless Organization*, Wiley, 2018. Sobre la seguridad psicológica y por qué la gente evita alzar la voz en los temas difíciles.
