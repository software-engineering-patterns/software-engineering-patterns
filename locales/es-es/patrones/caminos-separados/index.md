---
title: Caminos separados
slug: caminos-separados
category: domain-driven-design
kind: pattern
summary: Cuando el beneficio de integrar dos contextos delimitados es pequeño y el coste es grande, decide no integrarlos en absoluto y deja que cada uno resuelva sus propios problemas de forma independiente.
aliases:
  - Separate Ways
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - decoupling
related:
  - mapa-de-contextos
  - contexto-delimitado
  - conformista
  - núcleo-compartido
  - capa-anticorrupción
  - no-te-repitas
  - asociación
  - cliente-proveedor
---
# Caminos separados

## Resumen

Caminos separados es la decisión de no tener ninguna integración entre dos contextos delimitados (consulta [Contexto delimitado](../contexto-delimitado/)). Cada contexto atiende sus necesidades por su cuenta, aunque eso signifique algo de datos o funcionalidad duplicados, porque conectarlos costaría más de lo que devuelve. Es la relación más barata de mantener en el [Mapa de contextos](../mapa-de-contextos/), y la que los equipos pasan por alto con más frecuencia.

## Intención

Liberar a dos equipos del coste de coordinarse y traducir cuando sus contextos tienen poca necesidad real uno del otro, para que cada uno pueda desarrollar una solución simple y especializada dentro de su propio alcance.

## Problema

Un grupo hotelero construye una app nueva para huéspedes con check-in desde el móvil. La persona gerente de producto lista todo lo que la app podría mostrar, y un elemento es «saldo de puntos de fidelización». La fidelización vive en un sistema de 15 años de antigüedad operado por otro departamento. No tiene API, solo una exportación nocturna por lotes al almacén de datos y una pantalla web para el personal de recepción.

El equipo de la app estima la integración. Necesitarían que el equipo de fidelización construyera una API (no está en su hoja de ruta), o tendrían que leer la exportación del almacén de datos (con un día de retraso y propiedad de otro equipo más), más una [Capa anticorrupción](../capa-anticorrupción/) para traducir los registros de miembros del sistema de fidelización, más el emparejamiento de identidades entre las cuentas de la app y los números de fidelización. Siendo realistas, tres meses y la buena voluntad de dos equipos.

Después alguien pregunta qué harían los huéspedes con su saldo de puntos en una app de check-in. La respuesta: casi nada. Los huéspedes consultan sus puntos rara vez, y el sitio web de fidelización ya los muestra. La integración costaría un trimestre del año del equipo por una funcionalidad que poca gente notaría.

Cualquier persona arquitecta ha visto el reflejo opuesto: como dos sistemas tocan conceptos relacionados, alguien decide que deben estar conectados. La conexión se convierte en una dependencia, la dependencia se convierte en una carga de coordinación, y la carga frena a ambos equipos durante años.

## Contexto y fuerzas

- **La integración siempre es cara.** Requiere acuerdos, traducción, pruebas entre equipos, monitorización y lanzamientos coordinados. Esos costes continúan durante toda la vida de la conexión.
- **No toda relación aporta valor.** Dos contextos pueden compartir un concepto (huéspedes, productos, personas empleadas) sin necesitar compartir datos sobre él.
- **La [duplicación](https://en.wikipedia.org/wiki/Duplicate_code) a veces es más barata que el acoplamiento.** Reconstruir localmente una capacidad pequeña puede costar mucho menos que depender de la de alguien más.
- **Los equipos quieren autonomía.** Cada dependencia le da a otro equipo poder de veto sobre tu calendario.
- **Las personas usuarias pueden cubrir los huecos.** Un enlace a otra aplicación, o un proceso humano, puede atender una necesidad rara sin integración entre sistemas.
- **Los requisitos cambian.** Un contexto que hoy no necesita integración podría necesitarla el año que viene, y revertir caminos separados después significa construir la integración desde cero.

## Solución

Declara que un contexto delimitado no tiene conexión con los demás, y deja que las personas desarrolladoras encuentren soluciones simples y especializadas dentro de ese alcance pequeño. Registra la decisión en el mapa de contextos, con el razonamiento, para que se lea como una elección y no como una omisión.

Caminos separados no significa que los dos contextos no compartan nada en el mundo real. Significa:

- **Ninguna dependencia en tiempo de ejecución.** Ninguno de los dos contextos llama al otro ni consume sus eventos.
- **Ningún código ni esquema compartido.** Ningún [Núcleo compartido](../núcleo-compartido/), ninguna tabla de base de datos compartida.
- **Soluciones locales para necesidades locales.** Si cada contexto necesita un poco de la misma capacidad, cada uno construye su propia versión simple.
- **Puentes opcionales a nivel humano o de interfaz.** Un hipervínculo, un procedimiento manual o un informe periódico pueden conectar a los dos para las personas usuarias sin crear una dependencia de software.

Los participantes son simplemente los dos (o más) contextos delimitados, sus equipos y la entrada en el mapa de contextos que registra su independencia deliberada.

Esto se distingue de las otras relaciones de forma clara. [Conformista](../conformista/) y [Capa anticorrupción](../capa-anticorrupción/) suponen ambas que te integras y deciden cómo. [Asociación](../asociación/), [Cliente-proveedor](../cliente-proveedor/) y núcleo compartido describen cómo coordinan los equipos una integración. Caminos separados decide que no hay nada que coordinar.

## Estructura

```mermaid
flowchart LR
    subgraph App["Guest app context"]
        CheckIn["Mobile check-in"]
        Perks["Simple local perks<br/>(app-only offers)"]
    end
    subgraph Loyalty["Loyalty context"]
        Members["Member accounts"]
        Points["Points ledger"]
    end
    CheckIn -. "deep link only, no data exchange" .-> Web["Loyalty website"]
    Web --- Members
```

No hay flecha entre el modelo de la app para huéspedes y el modelo de fidelización. La app ofrece sus propios beneficios simples, exclusivos de la app, en lugar de puntos de fidelización reales, y enlaza al sitio web de fidelización cuando un huésped quiere ver sus puntos. El enlace punteado es un camino de navegación para una persona, no un flujo de datos entre sistemas.

## Ejemplo

La app para huéspedes mantiene su propio catálogo diminuto de beneficios en lugar de integrarse con la plataforma de fidelización. También construye un enlace profundo para que los huéspedes puedan saltar al sitio web de fidelización, donde inician sesión por separado. Nada en este código llama al sistema de fidelización ni depende de su modelo.

```typescript
// The guest app's own small model. It does not mirror loyalty tiers or points.
export interface Stay {
  confirmationCode: string;
  propertyCode: string;
  arrival: string;   // ISO date, for example "2026-12-20"
  nights: number;
  roomType: "standard" | "deluxe" | "suite";
  bookedViaApp: boolean;
}

export interface AppPerk {
  code: string;
  title: string;
  description: string;
}

type PerkRule = { perk: AppPerk; applies: (stay: Stay) => boolean };

// A local, deliberately simple rule set owned by the app team.
const PERK_RULES: PerkRule[] = [
  {
    perk: { code: "LATE-CHECKOUT", title: "Late checkout", description: "Check out as late as 1 p.m. at no charge." },
    applies: (stay) => stay.bookedViaApp,
  },
  {
    perk: { code: "WELCOME-DRINK", title: "Welcome drink", description: "One drink at the lobby bar on arrival day." },
    applies: (stay) => stay.nights >= 3,
  },
  {
    perk: { code: "SUITE-BREAKFAST", title: "Breakfast included", description: "Daily breakfast for two." },
    applies: (stay) => stay.roomType === "suite",
  },
];

export function perksFor(stay: Stay): AppPerk[] {
  return PERK_RULES.filter((rule) => rule.applies(stay)).map((rule) => rule.perk);
}

// A link for people, not an integration between systems.
export function loyaltyWebsiteLink(stay: Stay): URL {
  const url = new URL("https://loyalty.example-hotels.com/account");
  url.searchParams.set("utm_source", "guest-app");
  url.searchParams.set("property", stay.propertyCode);
  return url;
}
```

La pantalla de check-in compone estas piezas sin saber nunca que el sistema de fidelización existe.

```typescript
interface CheckInScreen {
  greeting: string;
  perks: AppPerk[];
  pointsLink: { label: string; href: string };
}

export function buildCheckInScreen(guestFirstName: string, stay: Stay): CheckInScreen {
  return {
    greeting: `Welcome, ${guestFirstName}. Your room is almost ready.`,
    perks: perksFor(stay),
    pointsLink: { label: "View your loyalty points", href: loyaltyWebsiteLink(stay).toString() },
  };
}

const screen = buildCheckInScreen("Dana", {
  confirmationCode: "HX7Q2M",
  propertyCode: "SEA-DT",
  arrival: "2026-12-20",
  nights: 3,
  roomType: "deluxe",
  bookedViaApp: true,
});
console.log(screen.perks.map((p) => p.code)); // ["LATE-CHECKOUT", "WELCOME-DRINK"]
```

El intercambio es visible. Los beneficios de la app no son beneficios de fidelización, y un miembro de nivel oro no verá en la app los beneficios de su nivel. El equipo lo aceptó, porque la alternativa era un trimestre de trabajo de integración por una funcionalidad de poco valor. Si después los miembros de nivel oro se quejan con fuerza, la entrada del mapa de contextos le dice al siguiente equipo exactamente qué se decidió y por qué, y la integración puede planificarse como se debe.

## Cuándo usarlo

- El valor de conectar dos contextos es bajo en comparación con el coste de construir y mantener la conexión.
- El otro sistema no tiene una interfaz utilizable, y crear una requeriría la hoja de ruta de otro equipo.
- El solapamiento entre los contextos es lo bastante pequeño para que cada uno lo resuelva localmente con código o datos simples.
- Las personas usuarias pueden cubrir el hueco por sí mismas con un enlace, un paso manual o un informe, y rara vez necesitan hacerlo.
- La distancia organizacional es grande: departamentos, empresas o regímenes regulatorios distintos ralentizan la coordinación.
- Estás decidiendo dónde no gastar esfuerzo, para que tu [Dominio central](../dominio-central/) reciba más.

## Cuándo no usarlo

- Las personas usuarias necesitan información consistente y al día en ambos contextos, y la inconsistencia causaría daño real (reservas dobles, precios equivocados, violaciones de cumplimiento).
- La capacidad duplicada es grande o compleja, así que construirla dos veces es más caro que integrarse una vez.
- Los datos duplicados deben mantenerse sincronizados. Dos copias mantenidas de forma independiente del mismo hecho se separan rápido.
- Los dos contextos son centrales para el mismo proceso de negocio. Separarlos empuja el trabajo de integración hacia las personas, que lo harán con hojas de cálculo y copiar y pegar.
- Estás usando «caminos separados» para evitar una conversación difícil con otro equipo. Si la integración es valiosa, negocia una relación [Cliente-proveedor](../cliente-proveedor/) o de [Asociación](../asociación/) en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin código de integración, contratos ni coordinación entre equipos | Funcionalidad o datos duplicados en cada contexto |
| Cada equipo avanza a su propio ritmo con autonomía total | Las personas usuarias pueden ver información inconsistente o necesitar cambiar de aplicación |
| Soluciones locales simples y especializadas | Revertir la decisión después significa construir la integración desde cero |
| Elimina el acoplamiento en tiempo de ejecución y los fallos en cascada entre contextos | Las oportunidades que necesitan datos combinados son más difíciles de aprovechar |
| Libera esfuerzo para trabajo más valioso | Puede confundirse con descuido a menos que la decisión quede registrada |

La tensión central está entre los costes del acoplamiento y los costes de la duplicación. El instinto de [No te repitas](../no-te-repitas/) (DRY) empuja hacia una sola implementación compartida. Pero DRY trata del conocimiento dentro de un diseño, y entre contextos delimitados la misma palabra a menudo significa un conocimiento distinto. Cuando dos contextos compartirían solo un poco, la duplicación es barata y local, mientras que el acoplamiento es caro y se extiende. Elige caminos separados cuando el valor de la integración es claramente pequeño, y pon por escrito las condiciones bajo las cuales lo revisarías de nuevo.

## Notas de implementación

- **Registra la decisión.** Pon la relación en el mapa de contextos con una justificación corta y un desencadenante para revisarla, como «integrar si más del 5 % de los tickets de soporte mencionan los puntos».
- **Mantén pequeñas las soluciones locales.** Si tu versión local de la capacidad del otro contexto empieza a crecer, esa es una señal de que la decisión debería revisarse, no de que deberías construir un segundo sistema de fidelización.
- **Nombra las cosas de forma distinta.** Llamar «beneficios de la app» a la funcionalidad en lugar de «beneficios de fidelización» evita que las personas usuarias y desarrolladoras esperen que coincida con el otro sistema.
- **Prefiere los puentes a nivel de interfaz.** Los enlaces y la navegación integrada ayudan a las personas usuarias sin crear dependencias de datos.
- **Cuidado con la integración oculta.** Un script nocturno que copia una tabla «solo esta vez» es una integración. Asúmela como tal o quítala.
- **Revísalo periódicamente.** Los mapas de contextos cambian a medida que cambia el negocio; revisa las relaciones de caminos separados cuando cambie la estrategia.

## Usos conocidos

- Evans describe el patrón en *Domain-Driven Design* con la observación de que la integración siempre es cara y a veces el beneficio es pequeño, y el *Domain-Driven Design Reference* de 2015 lo mantiene entre los patrones de mapeo de contextos.
- La guía de análisis de dominio de Microsoft lista caminos separados entre las relaciones de contexto a considerar al modelar microservicios.
- Muchas organizaciones operan herramientas internas (informes de gastos, servicios de asistencia, reserva de salas) que mantienen sus propias listas de personas empleadas o de clientes en lugar de integrarse con todos los demás sistemas, enlazando hacia fuera donde se necesita.

## Patrones relacionados

- [Mapa de contextos](../mapa-de-contextos/): donde se registra caminos separados para que la ausencia de integración se lea como una decisión.
- [Contexto delimitado](../contexto-delimitado/): las unidades que se mantienen aparte.
- [Conformista](../conformista/): el extremo opuesto, integrarse adoptando por completo el otro modelo.
- [Capa anticorrupción](../capa-anticorrupción/): integración con traducción completa; la alternativa cara que caminos separados evita.
- [Núcleo compartido](../núcleo-compartido/): el acoplamiento más estrecho entre contextos; caminos separados es el más suelto.
- [Asociación](../asociación/): coordinación estrecha entre dos equipos; apropiada cuando el valor de la integración es alto, que es el caso opuesto.
- [Cliente-proveedor](../cliente-proveedor/): la relación que hay que negociar cuando la integración de verdad vale la pena.
- [No te repitas](../no-te-repitas/): el principio que caminos separados parece violar, y por qué no se aplica entre las fronteras de los contextos.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 3, «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, capítulo 4, «Integrating Bounded Contexts». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, «Using domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, referencia y hoja de consulta de «Context Mapping». <https://github.com/ddd-crew/context-mapping>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, edición del 20.º aniversario, Addison-Wesley, 2019 (sobre DRY como una regla sobre el conocimiento, no sobre el código).
- Wikipedia, «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
