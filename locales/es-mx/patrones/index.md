# Patrones

Este es el catálogo completo: 10 entradas en 1 categorías. Cada entrada es un patrón, un principio, un antipatrón, un olor de código o una refactorización, y cada una tiene su propia página con una explicación, un ejemplo en TypeScript, orientación sobre cuándo usarla y cuándo no usarla, y referencias.

## Categorías

- [Diseño orientado a objetos](#diseño-orientado-a-objetos) (10)

## Diseño orientado a objetos

Los patrones clásicos de diseño creacionales, estructurales y de comportamiento para componer objetos y clases.

- [Fábrica abstracta](fábrica-abstracta/): Proporciona una interfaz para crear toda una familia de objetos relacionados, de modo que el código cliente obtenga un conjunto compatible sin nombrar ninguna clase concreta.
- [Constructor](constructor/): Separa la construcción paso a paso de un objeto complejo de su representación final, para que los mismos pasos produzcan resultados válidos y a menudo inmutables.
- [Método de fábrica](método-de-fábrica/): Define un método para crear un objeto y deja que las subclases o quienes lo llaman decidan qué clase concreta devuelve, para que el código que lo rodea dependa solo de una interfaz.
- [Prototipo](prototipo/): Crea objetos nuevos copiando una instancia existente ya configurada por completo, en lugar de construir cada uno desde cero a través de su clase.
- [Singleton](singleton/): Garantiza que una clase tenga exactamente una instancia y da al programa una forma conocida de llegar a ella, normalmente a costa de un estado global oculto.
- [Adaptador](adaptador/): Convierte la interfaz de una clase existente en la interfaz que tu código espera, para que clases con interfaces incompatibles puedan trabajar juntas sin cambios.
- [Puente](puente/): Separa una abstracción de su implementación en dos jerarquías de clases distintas unidas por una referencia, para que cada lado crezca sin multiplicar al otro.
- [Compuesto](compuesto/): Compone objetos en estructuras de árbol y permite que los clientes traten un solo objeto y un grupo de objetos a través de la misma interfaz.
- [Decorador](decorador/): Envuelve un objeto en otro objeto con la misma interfaz que agrega comportamiento antes o después de delegar, para que las responsabilidades se apilen en tiempo de ejecución sin subclases.
- [Fachada](fachada/): Proporciona una interfaz simple y orientada a tareas frente a un subsistema complicado, para que la mayoría de los clientes nunca necesite aprender sus muchas clases.
