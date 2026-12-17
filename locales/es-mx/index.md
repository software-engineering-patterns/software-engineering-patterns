# Patrones de ingeniería de software

Un [patrón de diseño de software](https://en.wikipedia.org/wiki/Software_design_pattern) es una solución reutilizable y con nombre para un problema que aparece una y otra vez en el software. Este sitio explica cientos de ellos, uno por página, junto con los principios que los sustentan, los antipatrones y olores de código que señalan problemas, y las refactorizaciones que llevan el código de un diseño a otro mejor.

## Qué vas a encontrar aquí

El catálogo tiene cinco tipos de entrada:

- Los **patrones** describen una solución a un problema recurrente en un contexto, como [Interruptor automático](patrones/interruptor-automático/), [Estrategia](patrones/estrategia/) o [Fuente de eventos](patrones/fuente-de-eventos/).
- Los **principios** son pautas generales que aplican a muchos diseños, como el [Principio de responsabilidad única](patrones/principio-de-responsabilidad-única/) y [No vas a necesitarlo](patrones/no-vas-a-necesitarlo/).
- Los **antipatrones** son respuestas comunes a un problema que parecen razonables pero salen contraproducentes, como el [Objeto dios](patrones/objeto-dios/) y la [Gran bola de lodo](patrones/gran-bola-de-lodo/).
- Los **olores de código** son síntomas superficiales que suelen apuntar a un problema de diseño más profundo, como la [Función larga](patrones/función-larga/) y la [Envidia de funcionalidad](patrones/envidia-de-funcionalidad/).
- Las **refactorizaciones** son cambios pequeños que preservan el comportamiento y mejoran el código existente, como [Extraer función](patrones/extraer-función/) y [Reemplazar condicional con polimorfismo](patrones/reemplazar-condicional-con-polimorfismo/).

Las entradas se agrupan en categorías que van desde el diseño orientado a objetos clásico hasta la integración empresarial, los sistemas distribuidos, la resiliencia, la nube, los microservicios, la concurrencia, la programación funcional, los datos, el diseño guiado por el dominio, la seguridad, las pruebas, las interfaces de usuario, el diseño de API, DevOps, la organización de equipos, y la IA y el aprendizaje automático. La [lista de patrones](patrones/) muestra cada entrada por categoría.

## Cómo está organizada cada página

Cada página empieza con un resumen breve y luego explica el problema, las fuerzas que lo hacen difícil y la solución. La mayoría de las páginas incluye un diagrama de [Mermaid](https://mermaid.js.org/) y un ejemplo realista en [TypeScript](https://www.typescriptlang.org/). Cada página tiene una sección “Cuándo usarlo” y una sección “Cuándo no usarlo”, porque saber cuándo un patrón no encaja importa tanto como saber cuándo sí. Cada página termina con entradas relacionadas y una lista de referencias para seguir leyendo.

## De dónde vienen los patrones

Los patrones se descubren, no se inventan. La idea viene del arquitecto Christopher Alexander, cuyo libro [A Pattern Language](https://en.wikipedia.org/wiki/A_Pattern_Language) (1977) describió soluciones recurrentes en edificios y ciudades. Kent Beck y Ward Cunningham llevaron la idea al software en 1987, y el libro [Design Patterns: Elements of Reusable Object-Oriented Software](https://en.wikipedia.org/wiki/Design_Patterns) (1994) de Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides la hizo popular. Catálogos posteriores extendieron la idea a la arquitectura de software, las aplicaciones empresariales, la integración, los sistemas distribuidos y muchas otras áreas. Cada página cita sus fuentes, con enlaces a [Wikipedia](https://www.wikipedia.org/) y a los libros, artículos y publicaciones originales cuando es posible.

## Cómo usar este sitio

Lee un patrón cuando enfrentes el problema que resuelve, no antes. Un patrón es un punto de partida para una conversación de diseño, no una plantilla para copiar. La sección “Cuándo no usarlo” y la tabla de ventajas y desventajas de cada página están ahí para ayudarte a decidir si el patrón compensa su costo en tu situación.
