---
title: Código muerto
slug: código-muerto
category: code-smells
kind: code-smell
summary: Código que nunca puede ejecutarse, o cuyos resultados nadie usa, que se queda en el código fuente donde cuesta tiempo de lectura, pruebas y mantenimiento sin entregar nada.
aliases:
  - Código sin usar
  - Código inalcanzable
  - Código zombi
  - Dead Code
  - Unused Code
  - Unreachable Code
  - Zombie Code
tags:
  - maintainability
  - refactoring
  - code-quality
  - cleanup
related:
  - eliminar-código-muerto
  - flujo-de-lava
  - generalidad-especulativa
  - ancla-de-barco
  - interruptor-de-funcionalidades
  - comentarios
  - elemento-perezoso
  - no-vas-a-necesitarlo
---
# Código muerto

## Resumen

El [código muerto](https://en.wikipedia.org/wiki/Dead_code) es código que ya no hace nada útil: funciones que nadie llama, ramas a las que ninguna entrada puede llegar, parámetros que siempre se ignoran, interruptores de funcionalidades que llevan dos años «encendidos» y bloques de código comentado que alguien pensaba restaurar. Todavía hay que leerlo, compilarlo, revisarlo, migrarlo y mantenerlo pasando sus pruebas, así que te cuesta dinero cada mes sin entregar nada. La corrección casi siempre es borrarlo, porque el control de versiones lo recuerda por ti.

## Síntomas

- Una función, una clase o un export sin llamadores, o cuyos únicos llamadores son sus propias pruebas.
- Una rama protegida por una condición que no puede ser verdadera, como una verificación de un valor de estado que el tipo ya no permite, o código después de un `return` o un `throw` incondicional. Los compiladores lo llaman [código inalcanzable](https://en.wikipedia.org/wiki/Unreachable_code).
- Un parámetro que cada llamador pasa y la función nunca lee, o un valor de retorno que cada llamador descarta.
- Un interruptor de funcionalidad cuyo valor ha sido el mismo en todos los entornos durante meses, lo que deja permanentemente muerto un lado de cada `if`.
- Bloques de código comentado, a menudo con una nota como «conservar hasta que termine la migración» y una fecha que ya pasó hace mucho.
- Archivos llamados `legacy-`, `old-` o `-v1` que todavía compilan y todavía aparecen en los resultados de búsqueda.
- Las herramientas lo detectan: el compilador de TypeScript con `noUnusedLocals` y `noUnusedParameters`, las reglas `no-unused-vars` y `no-unreachable` de ESLint, o un escáner de todo el proyecto como Knip, que encuentra archivos, exports y dependencias sin usar.

## Por qué perjudica

El código muerto no es gratis solo porque nunca se ejecuta. Cada persona que se lo encuentra tiene que averiguar si importa. Un desarrollador que corrige un bug en el cálculo de impuestos encuentra dos funciones, `calculateTax` y `calculateTaxV2`, y tiene que rastrear los llamadores para saber que solo una está viva. Si adivina mal, corrige la muerta, la entrega, y el bug sigue ahí.

También **miente sobre el sistema**. Un `case` para un método de pago que ya dejaste de admitir sugiere que todavía lo admites. Las personas nuevas en el equipo construyen su modelo mental a partir de lo que dice el código, y las ramas muertas les enseñan un sistema que ya no existe.

**Grava cada cambio.** Un renombramiento, una actualización de biblioteca o un cambio de tipo también tiene que actualizar el código muerto, o la compilación se rompe. Los equipos gastan horas reales migrando a una versión nueva de una API código que no tiene llamadores.

**Infla las suites de pruebas y los números de cobertura.** Las pruebas que ejercitan funciones muertas pasan para siempre, consumen tiempo en cada compilación y hacen que la cobertura parezca mejor de lo que de verdad es la cobertura del comportamiento vivo.

Por último, el código muerto puede **revivir por accidente**, que es el resultado más peligroso. El caso más conocido es la pérdida bursátil de 2012 en [Knight Capital Group](https://en.wikipedia.org/wiki/Knight_Capital_Group). El código de una función antigua, sin usar durante años, seguía presente en los servidores, y una nueva versión reutilizó un indicador que alguna vez lo había activado. Un servidor se quedó sin el despliegue, el indicador despertó el código antiguo y la firma perdió unos 440 millones de dólares en menos de una hora. Borrar el código antiguo habría eliminado ese camino por completo.

## Causas

- **Miedo a borrar.** «Alguien podría necesitarlo» parece más seguro que quitarlo. Este miedo, acumulado durante años, es el antipatrón [Flujo de lava](../flujo-de-lava/); el código muerto es el residuo que deja en los archivos individuales.
- **Los requisitos cambiaron.** Una decisión de producto retira una funcionalidad, se quita el punto de entrada en la interfaz de usuario y el código detrás se queda.
- **Refactorización incompleta.** Un desarrollador escribe una implementación nueva, cambia los llamadores y olvida borrar la antigua.
- **Interruptores de funcionalidades que nunca se limpiaron.** Los interruptores de lanzamiento deben ser de vida corta; sin una fecha de retiro se convierten en bifurcaciones permanentes con un lado muerto. Ver [Interruptor de funcionalidades](../interruptor-de-funcionalidades/).
- **Código escrito para el futuro.** Ganchos y opciones añadidos «por si los necesitamos» que nadie necesitó nunca. Eso es [Generalidad especulativa](../generalidad-especulativa/); en cuanto queda claro que la necesidad no va a llegar, es código muerto.
- **Copiar y pegar.** Un desarrollador copia un módulo y solo usa la mitad.
- **Herramientas débiles.** Los códigos grandes con despacho dinámico, reflexión o enrutamiento basado en cadenas hacen difícil demostrar que algo no se usa, así que nadie lo intenta.

## Ejemplo

Un servicio de pedidos ha crecido durante tres años. El equipo se pasó a un nuevo motor de precios el año pasado, retiró los pagos con cheque y encendió en todas partes un interruptor de «nuevo checkout» en marzo.

```typescript
type PaymentMethod = "card" | "bank_transfer" | "wallet";

interface Order {
  id: string;
  lines: { sku: string; unitPriceCents: number; quantity: number }[];
  paymentMethod: PaymentMethod;
}

const flags = { newCheckout: true }; // on in every environment since March

export function totalCents(order: Order, legacyRounding = false): number {
  const sum = order.lines.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);
  // if (legacyRounding) {
  //   return Math.floor(sum / 100) * 100; // removed for EU launch, keep for now
  // }
  return sum;
}

// Old pricing engine. Replaced by PricingEngineV2 in the 2.0 release.
export function totalCentsLegacy(order: Order): number {
  let sum = 0;
  for (const line of order.lines) sum += line.unitPriceCents * line.quantity;
  return Math.round(sum * 1.0);
}

export function paymentInstructions(order: Order): string {
  if (!flags.newCheckout) {
    return "Please complete payment on the next page.";
  }
  switch (order.paymentMethod) {
    case "card":
      return "Your card will be charged when the order ships.";
    case "bank_transfer":
      return `Transfer the total to account 12-3456, reference ${order.id}.`;
    case "wallet":
      return "Approve the payment in your wallet app.";
    default:
      // Checks were retired in 2023, but just in case.
      if ((order.paymentMethod as string) === "check") {
        return "Mail your check to 100 Main St.";
      }
      throw new Error(`Unknown payment method ${order.paymentMethod}`);
  }
}

export function placeOrder(order: Order): { total: number; instructions: string } {
  const total = totalCents(order, false);
  return { total, instructions: paymentInstructions(order) };
}
```

Hay cinco tipos de código muerto en unas cuarenta líneas. El parámetro `legacyRounding` siempre es `false` y solo se lee en un comentario. El bloque comentado es un fósil. `totalCentsLegacy` no tiene llamadores (una búsqueda en todo el proyecto y Knip lo confirman). La rama `!flags.newCheckout` no puede ejecutarse en ningún entorno. A la rama «check» solo se puede llegar saltándose el sistema de tipos, y el tipo ya no admite cheques. La versión limpia conserva cada comportamiento vivo y nada más:

```typescript
type PaymentMethod = "card" | "bank_transfer" | "wallet";

interface Order {
  id: string;
  lines: { sku: string; unitPriceCents: number; quantity: number }[];
  paymentMethod: PaymentMethod;
}

export function totalCents(order: Order): number {
  return order.lines.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);
}

export function paymentInstructions(order: Order): string {
  switch (order.paymentMethod) {
    case "card":
      return "Your card will be charged when the order ships.";
    case "bank_transfer":
      return `Transfer the total to account 12-3456, reference ${order.id}.`;
    case "wallet":
      return "Approve the payment in your wallet app.";
    default: {
      const unreachable: never = order.paymentMethod;
      throw new Error(`Unknown payment method ${String(unreachable)}`);
    }
  }
}

export function placeOrder(order: Order): { total: number; instructions: string } {
  return { total: totalCents(order), instructions: paymentInstructions(order) };
}
```

La verificación `never` en la rama `default` no es código muerto. Es una verificación de exhaustividad: el compilador demuestra que la rama es inalcanzable hoy y rompe la compilación si alguien añade un método de pago sin gestionarlo. Esa es la diferencia entre una protección deliberada y un estorbo sobrante. Quitar el interruptor también significa borrarlo del servicio de indicadores, para que nadie pueda volver a activarlo y despertar el camino antiguo.

## Refactorizaciones que ayudan

- [Eliminar código muerto](../eliminar-código-muerto/): el movimiento central. Bórralo, haz commit con un mensaje que diga qué se quitó y por qué, y confía en el control de versiones si alguna vez lo necesitas de vuelta.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): quita los parámetros sin usar, lo que a menudo hace visible más código muerto en los llamadores.
- [Integrar función](../integrar-función/) e [Integrar clase](../integrar-clase/): cuando lo que queda después de borrar es un envoltorio delgado que ya no tiene nada que decir.
- [Colapsar jerarquía](../colapsar-jerarquía/): cuando borrar una subclase muerta deja una jerarquía con un solo miembro.

Pasos prácticos que hacen seguro el borrado:

1. Demuestra que no se usa. Usa el compilador y un escáner para las referencias estáticas, y después revisa las dinámicas: reflexión, rutas registradas por cadena, gestores de mensajes, trabajos programados y APIs públicas que consumen otros equipos.
2. Para cualquier cosa alcanzable desde fuera, añade primero una línea de log o un contador y observa producción durante unas semanas. Cero accesos a lo largo de un ciclo de negocio completo (incluidos los trabajos de fin de mes) es evidencia fuerte.
3. Borra en un commit pequeño y separado para que sea fácil de revisar y fácil de revertir.
4. Activa `noUnusedLocals`, `noUnusedParameters` y un escáner de exports muertos en la integración continua para que el código muerto nuevo se detecte en la revisión.

## Cuándo usarlo

Tolerar código que parece muerto es razonable en unos cuantos casos acotados:

- **APIs públicas de bibliotecas.** Una función exportada sin llamadores en tu repositorio puede tener muchos llamadores en el código de tus usuarios. Márcala como obsoleta, anuncia una versión de retiro y bórrala entonces.
- **Código alcanzable solo de forma dinámica.** Los puntos de entrada de plugins, los objetivos de reflexión y los ganchos de un framework pueden parecer sin usar para las herramientas estáticas. Márcalos para que las herramientas y las personas sepan que están vivos.
- **Un interruptor que sigue en un lanzamiento activo.** Los dos lados están vivos hasta que termina el lanzamiento; se convierte en código muerto el día en que termina.
- **Verificaciones de exhaustividad y aserciones defensivas** como la rama `never` de arriba. Son inalcanzables por diseño y se ganan su lugar.
- **Durante una migración corta y planificada**, cuando los caminos antiguo y nuevo coexisten detrás de una [Rama por abstracción](../rama-por-abstracción/) y el retiro está programado.

## Cuándo no usarlo

Borra el código cuando:

- Está comentado. El control de versiones guarda el historial; los comentarios no son un archivo histórico.
- Una función o un módulo no ha tenido llamadas en producción durante un ciclo de negocio completo y no tiene consumidores externos.
- Un interruptor de funcionalidad ha estado totalmente encendido (o totalmente apagado) en todas partes y el lanzamiento terminó.
- El código depende de una biblioteca, un servicio o un esquema que estás intentando quitar. El código muerto a menudo es lo que bloquea una actualización.
- Estás a punto de cambiarlo o migrarlo. Nunca portes código muerto a un framework nuevo.
- Contiene un camino latente que la configuración podría reactivar, como en el caso de Knight Capital. El código latente que todavía se puede encender es un riesgo, no un archivo histórico.

## Patrones relacionados

- [Eliminar código muerto](../eliminar-código-muerto/): la refactorización que cura este olor.
- [Flujo de lava](../flujo-de-lava/): el antipatrón (un hábito organizacional de nunca borrar) que produce código muerto a gran escala. El código muerto es el síntoma en un archivo; el flujo de lava es el fallo de proceso en todo un sistema.
- [Generalidad especulativa](../generalidad-especulativa/): código escrito para necesidades que nunca llegaron. Está sin usar desde que nace en lugar de abandonarse después, pero la cura es la misma.
- [Elemento perezoso](../elemento-perezoso/): código que se ejecuta pero hace demasiado poco para justificarse. El código muerto no hace nada en absoluto.
- [Ancla de barco](../ancla-de-barco/): un componente o una biblioteca sin usar que se conserva porque fue caro de adquirir.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): una fuente importante de ramas muertas cuando los interruptores sobreviven a su lanzamiento.
- [Comentarios](../comentarios/): el código comentado es los dos olores a la vez.
- [No vas a necesitarlo](../no-vas-a-necesitarlo/): el principio que evita que se escriba mucho código muerto.

## Referencias y lecturas adicionales

- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Incluye Dead Code entre sus olores, con ejercicios.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Describe la refactorización Remove Dead Code. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. Cubre el ciclo de vida y el retiro de los interruptores. <https://martinfowler.com/articles/feature-toggles.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Argumenta en contra del código comentado.
- Documentación de TypeScript, opción del compilador «noUnusedLocals». <https://www.typescriptlang.org/tsconfig/#noUnusedLocals>
- Documentación de ESLint, regla «no-unreachable». <https://eslint.org/docs/latest/rules/no-unreachable>
- Knip, una herramienta para encontrar archivos, exports y dependencias sin usar en proyectos de JavaScript y TypeScript. <https://knip.dev/>
- Wikipedia, «Dead code». <https://en.wikipedia.org/wiki/Dead_code>
- Wikipedia, «Knight Capital Group». <https://en.wikipedia.org/wiki/Knight_Capital_Group>
