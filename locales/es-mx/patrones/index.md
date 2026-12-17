# Patrones

Este es el catálogo completo: 249 entradas en 9 categorías. Cada entrada es un patrón, un principio, un antipatrón, un olor de código o una refactorización, y cada una tiene su propia página con una explicación, un ejemplo en TypeScript, orientación sobre cuándo usarla y cuándo no usarla, y referencias.

## Categorías

- [Diseño orientado a objetos](#diseño-orientado-a-objetos) (50)
- [GRASP](#grasp) (9)
- [Principios](#principios) (30)
- [Arquitectura de software](#arquitectura-de-software) (30)
- [Arquitectura de aplicaciones empresariales](#arquitectura-de-aplicaciones-empresariales) (48)
- [Integración empresarial](#integración-empresarial) (17)
- [Seguridad](#seguridad) (25)
- [Pruebas](#pruebas) (33)
- [Interfaz de usuario](#interfaz-de-usuario) (7)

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
- [Peso ligero](peso-ligero/): Comparte un objeto inmutable entre muchos usos, guardando dentro de él el estado que es igual en todas partes y pasando desde afuera el estado que difiere.
- [Proxy](proxy/): Coloca un objeto sustituto con la misma interfaz frente a un objeto real para controlar el acceso a él, ya sea llamándolo a través de una red, creándolo de forma diferida o verificando primero los permisos.
- [Cadena de responsabilidad](cadena-de-responsabilidad/): Pasa una solicitud a lo largo de una cadena de objetos manejadores hasta que uno de ellos la resuelve, para que el emisor nunca necesite saber qué manejador va a actuar.
- [Comando](comando/): Convierte una solicitud en un objeto que lleva todo lo necesario para realizarla, para que puedas encolarla, registrarla, reintentarla o deshacerla como cualquier otro dato.
- [Intérprete](intérprete/): Representa la gramática de un lenguaje pequeño como una jerarquía de clases y evalúa oraciones de ese lenguaje recorriendo un árbol de esos objetos.
- [Iterador](iterador/): Da acceso secuencial a los elementos de una colección a través de un objeto cursor separado, sin exponer cómo los almacena la colección.
- [Mediador](mediador/): Dirige las interacciones entre un grupo de objetos a través de un objeto coordinador, para que los objetos dejen de referirse unos a otros directamente.
- [Memento](memento/): Captura el estado interno de un objeto en una instantánea opaca que otro objeto puede guardar y devolver después, para restaurar el estado sin romper el encapsulamiento.
- [Observador](observador/): Permite que un objeto anuncie sus cambios a cualquier número de objetos interesados mediante una interfaz de suscripción, para que quien anuncia nunca necesite saber quién escucha ni qué hace con la noticia.
- [Estado](estado/): Permite que un objeto cambie su comportamiento cuando cambia su estado interno delegando en un objeto de estado, para que las reglas de cada estado vivan juntas en lugar de estar dispersas en condicionales.
- [Estrategia](estrategia/): Define una familia de algoritmos intercambiables detrás de una sola interfaz, para que el código que los usa pueda elegir uno en tiempo de ejecución sin saber cómo funciona.
- [Método plantilla](método-plantilla/): Define una vez el esqueleto de un algoritmo en una clase base y deja que las subclases completen pasos específicos, para que la secuencia general se mantenga fija mientras los detalles varían.
- [Visitante](visitante/): Representa una operación sobre los elementos de una estructura de objetos como un objeto separado, para que puedas agregar operaciones nuevas sin cambiar las clases de los elementos.
- [Pool de objetos](pool-de-objetos/): Mantén un conjunto acotado de objetos inicializados y reutilizables y préstalos a pedido, para que la costosa creación ocurra rara vez y el número de objetos vivos nunca rebase un límite.
- [Inicialización diferida](inicialización-diferida/): Retrasa la creación de un objeto, el cálculo de un valor o la adquisición de un recurso hasta la primera vez que realmente se necesita, y conserva el resultado para cada uso posterior.
- [Multiton](multiton/): Garantiza exactamente una instancia de una clase por clave y da a quienes llaman un único punto de acceso que devuelve la instancia de una clave, creándola en la primera solicitud.
- [Inyección de dependencias](inyección-de-dependencias/): Dale a un objeto los colaboradores que necesita desde fuera, normalmente a través de su constructor, en lugar de dejar que los cree o los busque por su cuenta.
- [Inversión de control](inversión-de-control/): Deja que un framework o un contenedor sea dueño del flujo de control y llame a tu código en los momentos correctos, en lugar de que tu código llame a una biblioteca paso a paso.
- [Localizador de servicios](localizador-de-servicios/): Ofrece un registro central al que el código le pide, en tiempo de ejecución, la implementación de un servicio que necesita, para que quienes llaman dependan del registro en lugar de clases concretas.
- [Objeto nulo](objeto-nulo/): Representa la ausencia de un colaborador con un objeto que implementa la interfaz esperada y no hace nada, para que quienes llaman nunca tengan que verificar si es nulo.
- [Objeto tipo](objeto-tipo/): Modela las clases de una cosa como instancias de una clase "tipo" en lugar de como subclases, para que se puedan definir tipos nuevos como datos en tiempo de ejecución sin escribir ni desplegar código.
- [Objeto de extensión](objeto-de-extensión/): Permite que un objeto adquiera interfaces nuevas a posteriori adjuntando objetos de extensión separados que los clientes buscan por clave, en lugar de ensanchar la interfaz propia del objeto.
- [Objeto rol](objeto-rol/): Modela los distintos roles que desempeña un objeto como objetos rol separados adjuntos a un núcleo compartido, para que los roles se puedan agregar y quitar en tiempo de ejecución sin subclases.
- [Mixin](mixin/): Empaqueta una porción reutilizable de comportamiento como una clase parametrizada por su superclase, para que puedas agregarla a muchas clases sin relación sin una jerarquía de herencia profunda.
- [Interfaz marcadora](interfaz-marcadora/): Etiqueta un tipo con una interfaz que no agrega métodos, para que el código pueda verificar en tiempo de compilación o de ejecución que un valor tiene una propiedad que el sistema de tipos no puede expresar de otra forma.
- [Delegación](delegación/): Haz que un objeto entregue parte de su trabajo a otro objeto que guarda, en lugar de heredar ese trabajo de una superclase, para que la reutilización venga de una composición que tú controlas.
- [Interfaz fluida](interfaz-fluida/): Diseña una API para que las llamadas se encadenen y se lean como una oración del dominio del problema, normalmente haciendo que cada método devuelva un objeto que ofrece el siguiente paso razonable.
- [Datos privados de clase](datos-privados-de-clase/): Mueve los atributos de una clase que se asignan una sola vez a un objeto de datos separado y cerrado, para que ni siquiera los métodos propios de la clase puedan cambiarlos después de la construcción.
- [Sirviente](sirviente/): Pon una operación compartida por varias clases sin relación en un solo objeto auxiliar que recibe como parámetros los objetos a los que sirve, en lugar de copiar la operación en cada clase.
- [Doble despacho](doble-despacho/): Elige el código que se ejecuta según los tipos en tiempo de ejecución de dos objetos haciendo dos llamadas virtuales encadenadas, cada una de las cuales resuelve uno de los tipos.
- [La adquisición de recursos es inicialización](la-adquisición-de-recursos-es-inicialización/): Ata cada recurso a la vida de un objeto que lo adquiere al crearse y lo libera automáticamente cuando sale de su ámbito, para que la limpieza ocurra en cada ruta de salida.
- [Objeto inmutable](objeto-inmutable/): Construye objetos cuyo estado queda fijo en la construcción y expón operaciones que devuelven objetos nuevos en lugar de cambiar el viejo, para que cualquier referencia se pueda compartir con seguridad.
- [Máquina de estados finitos](máquina-de-estados-finitos/): Modela el ciclo de vida de un componente como un conjunto fijo de estados con nombre y transiciones explícitas impulsadas por eventos entre ellos, para que cada cambio permitido esté declarado y cualquier otro cambio se rechace.
- [Módulo](módulo/): Agrupa el estado y las funciones relacionados detrás de una unidad con nombre que expone una API pública pequeña y mantiene privado todo lo demás.
- [Interceptor](interceptor/): Deja que un framework llame a extensiones registradas en puntos bien definidos de su procesamiento, pasándoles un objeto de contexto, para que se puedan agregar servicios nuevos sin cambiar el framework.
- [Fachada envolvente](fachada-envolvente/): Encapsula una API de bajo nivel basada en funciones (como las llamadas al sistema operativo) dentro de clases pequeñas, cohesivas y seguras en tipos que administran por ti los manejadores, los errores y la limpieza.
- [Configurador de componentes](configurador-de-componentes/): Permite que una aplicación enlace, inicialice, suspenda, reanude y desenlace implementaciones de componentes en tiempo de ejecución, guiada por la configuración, sin detener ni reconstruir la aplicación.
- [Interfaz de extensión](interfaz-de-extensión/): Permite que un componente exporte varias interfaces separadas y que los clientes pidan en tiempo de ejecución la que necesitan, para que el componente pueda adquirir capacidades nuevas sin romper a los clientes existentes.
- [Plugin](plugin/): Elige qué implementación de una interfaz usa la aplicación a partir de la configuración al arrancar, en lugar de fijar la elección en el código que compila contra la interfaz.
- [Especificación](especificación/): Envuelve en su propio objeto una regla de negocio que responde "¿este objeto califica?", para que la regla pueda nombrarse, combinarse con and, or y not, y reutilizarse para verificar, consultar y construir.

## GRASP

Patrones generales de software para asignar responsabilidades: pautas para decidir qué objeto debe hacer cada trabajo.

- [Experto en información](experto-en-información/): Dale una responsabilidad a la clase que ya tiene la información necesaria para cumplirla.
- [Creador](creador/): Haz que una clase sea responsable de crear instancias de otra clase cuando las contiene, las agrega, las registra, las usa de cerca o tiene los datos para inicializarlas.
- [Controlador](controlador/): Dirige cada operación del sistema desde la interfaz de usuario hacia un objeto ajeno a la interfaz que representa el sistema o un caso de uso, y que luego coordina los objetos de dominio que hacen el trabajo.
- [Bajo acoplamiento](bajo-acoplamiento/): Asigna las responsabilidades de modo que las clases dependan de tan pocas clases, y de tan poco sobre ellas, como el diseño lo permita.
- [Alta cohesión](alta-cohesión/): Asigna las responsabilidades de modo que cada clase haga un conjunto enfocado de cosas estrechamente relacionadas y siga siendo comprensible, mantenible y reutilizable.
- [Polimorfismo](polimorfismo/): Cuando el comportamiento varía según el tipo, dale a cada tipo su propia implementación de una operación compartida en lugar de probar el tipo con condicionales.
- [Fabricación pura](fabricación-pura/): Inventa una clase que no represente ningún concepto del dominio para poder darle una responsabilidad que dañaría la cohesión o el acoplamiento en cualquier otro lugar.
- [Indirección](indirección/): Pon un objeto intermedio entre dos componentes para que colaboren sin depender directamente uno del otro.
- [Variaciones protegidas](variaciones-protegidas/): Encuentra los lugares donde es probable el cambio o la inestabilidad y envuélvelos en una interfaz estable para que el resto del sistema no se altere cuando varíen.

## Principios

Principios de diseño como SOLID, DRY y YAGNI que guían las decisiones cuando ningún patrón específico aplica.

- [Principio de responsabilidad única](principio-de-responsabilidad-única/) (principio): Junta el código que cambia por la misma razón y separa el código que cambia por razones distintas, para que cada módulo responda a un solo grupo de interesados.
- [Principio abierto-cerrado](principio-abierto-cerrado/) (principio): Diseña los módulos para que puedas agregar comportamiento nuevo escribiendo código nuevo, en lugar de editar código que ya funciona y del que depende otro código.
- [Principio de sustitución de Liskov](principio-de-sustitución-de-liskov/) (principio): Un subtipo debe cumplir cada promesa que hace su supertipo, para que el código escrito contra el supertipo siga funcionando cuando recibe cualquier subtipo.
- [Principio de segregación de interfaces](principio-de-segregación-de-interfaces/) (principio): Dale a cada cliente una interfaz estrecha que contenga solo las operaciones que usa, para que los cambios en operaciones sin relación no puedan propagarse hacia él.
- [Principio de inversión de dependencias](principio-de-inversión-de-dependencias/) (principio): Haz que la política de alto nivel sea dueña de las abstracciones que necesita, y que los detalles de bajo nivel como las bases de datos y las API dependan de esas abstracciones, y no al revés.
- [No te repitas](no-te-repitas/) (principio): Dale a cada pieza de conocimiento de un sistema un solo hogar autorizado, y deriva todo lo demás de él, para que un cambio en el conocimiento sea un cambio en un solo lugar.
- [Mantenlo simple](mantenlo-simple/) (principio): Prefiere el diseño más simple que resuelva por completo el problema de hoy, porque cada pieza móvil extra cuesta comprensión, pruebas y mantenimiento durante el resto de la vida del sistema.
- [No vas a necesitarlo](no-vas-a-necesitarlo/) (principio): No construyas una capacidad hasta que la pida un requisito real y actual, porque las funcionalidades presuntas cuestan esfuerzo ahora, retrasan el valor real y cargan cada cambio posterior.
- [Ley de Deméter](ley-de-deméter/) (principio): Un método debería hablar solo con sus colaboradores inmediatos (su propio objeto, sus parámetros, los objetos que crea y sus componentes directos), nunca atravesarlos para llegar a extraños.
- [Separación de responsabilidades](separación-de-responsabilidades/) (principio): Divide un sistema de modo que cada parte se ocupe de una sola preocupación, lo que te permite razonar sobre ella, cambiarla y probarla sin tener todas las demás en la cabeza.
- [Ocultamiento de información](ocultamiento-de-información/) (principio): Oculta dentro de un módulo cada decisión de diseño que probablemente cambie, detrás de una interfaz que revele lo menos posible, para que la decisión pueda cambiar sin propagarse por el sistema.
- [Composición sobre herencia](composición-sobre-herencia/) (principio): Prefiere construir el comportamiento combinando objetos pequeños que guardan referencias entre sí antes que extender clases, y reserva la herencia para relaciones "es un" genuinas y estables.
- [Ordena, no preguntes](ordena-no-preguntes/) (principio): Dile a un objeto lo que quieres que se haga en lugar de sacarle sus datos, decidir por él y volver a meterle el resultado.
- [Separación de comandos y consultas](separación-de-comandos-y-consultas/) (principio): Cada método debería o bien cambiar el estado y no devolver nada, o bien devolver un valor y no cambiar nada, nunca ambas cosas.
- [Principio de la mínima sorpresa](principio-de-la-mínima-sorpresa/) (principio): Haz que un componente se comporte como la mayoría de quienes lo usan ya esperan, para que nada de lo que hace los sorprenda.
- [Principio de robustez](principio-de-robustez/) (principio): Sé conservador en lo que envías y liberal en lo que aceptas, sabiendo exactamente dónde la tolerancia se vuelve un riesgo.
- [Falla rápido](falla-rápido/) (principio): Detecta los errores lo antes posible y detente con una falla clara y visible en lugar de continuar en un estado malo.
- [Principio de Hollywood](principio-de-hollywood/) (principio): "No nos llames, nosotros te llamamos": deja que el framework o el componente de nivel superior decida cuándo se ejecuta tu código, en lugar de que tu código dirija el flujo.
- [Convención sobre configuración](convención-sobre-configuración/) (principio): Dale a cada decisión recurrente un valor por defecto sensato que la herramienta siga automáticamente, para que escribas configuración solo donde tu sistema se aparta de la norma.
- [Peor es mejor](peor-es-mejor/) (principio): Un diseño simple e incompleto que se publica y se extiende pronto a menudo le gana a uno correcto y completo que llega tarde, porque la simplicidad de la implementación impulsa la adopción y la mejora.
- [Regla del Boy Scout](regla-del-boy-scout/) (principio): Cada vez que toques código, déjalo un poco más limpio de como lo encontraste, para que el trabajo rutinario mejore la base de código de forma constante en lugar de degradarla poco a poco.
- [Regla de tres](regla-de-tres/) (principio): Tolera la segunda copia de código similar y refactoriza para quitar la duplicación cuando aparezca la tercera, porque tres ejemplos revelan la abstracción correcta mucho mejor que dos.
- [Principio de dependencias acíclicas](principio-de-dependencias-acíclicas/) (principio): No permitas ciclos en el grafo de dependencias entre componentes, para que cada componente se pueda compilar, probar y publicar sin arrastrar todo lo que depende de él.
- [Principio de dependencias estables](principio-de-dependencias-estables/) (principio): Haz que cada dependencia entre componentes apunte hacia el componente más estable, para que el código diseñado para cambiar seguido nunca sea algo de lo que dependa código difícil de cambiar.
- [Principio de abstracciones estables](principio-de-abstracciones-estables/) (principio): Un componente debería ser tan abstracto como estable, para que las partes de las que todo el mundo depende se puedan seguir extendiendo sin editarse.
- [Principio de equivalencia entre reutilización y liberación](principio-de-equivalencia-entre-reutilización-y-liberación/) (principio): Lo que compartes para reutilizar debe empaquetarse, versionarse y liberarse como una unidad, para que quienes dependen de ello puedan elegir cuándo adoptar los cambios.
- [Principio de cierre común](principio-de-cierre-común/) (principio): Pon en el mismo componente el código que cambia por las mismas razones y al mismo tiempo, y mantén separado el código que cambia por razones distintas.
- [Principio de reutilización común](principio-de-reutilización-común/) (principio): No obligues a quienes usan un componente a depender de cosas que no necesitan; las clases que se reutilizan juntas van juntas, y el resto va en otro lado.
- [Diseño por contrato](diseño-por-contrato/) (principio): Especifica las obligaciones y las garantías de cada rutina como precondiciones, postcondiciones e invariantes, para que quienes llaman y quienes implementan sepan exactamente quién es responsable de qué.
- [Ley de Gall](ley-de-gall/) (principio): Un sistema complejo que funciona siempre ha crecido a partir de un sistema simple que funcionaba, así que empieza con algo pequeño que corra y hazlo evolucionar.

## Arquitectura de software

Estructuras a gran escala para sistemas completos, como capas, arquitectura hexagonal y tuberías y filtros.

- [Arquitectura en capas](arquitectura-en-capas/): Organiza un sistema en capas horizontales, cada una de las cuales ofrece servicios a la capa de arriba y depende solo de la capa de abajo.
- [Arquitectura cliente-servidor](arquitectura-cliente-servidor/): Divide un sistema en servidores que son dueños de recursos y ofrecen servicios, y clientes que solicitan esos servicios a través de una red.
- [Arquitectura entre pares](arquitectura-entre-pares/): Construye un sistema a partir de nodos iguales que actúan cada uno como cliente y servidor a la vez, compartiendo recursos directamente entre sí en lugar de a través de un servidor central.
- [Tuberías y filtros](tuberías-y-filtros/): Divide una tarea de procesamiento en una secuencia de pasos independientes (filtros) conectados por canales (tuberías), para que cada paso transforme un flujo de datos y lo pase al siguiente.
- [Pizarra](pizarra/): Deja que varios componentes especialistas independientes cooperen en un problema sin una solución determinista conocida, leyendo y refinando resultados parciales en un almacén de datos compartido, bajo la dirección de un componente de control.
- [Intermediario](intermediario/): Desacopla a los clientes de la ubicación y la implementación de los servicios remotos enrutando cada solicitud a través de un intermediario que encuentra el servidor correcto, reenvía la llamada y devuelve el resultado.
- [Presentación-abstracción-control](presentación-abstracción-control/): Estructura un sistema interactivo como un árbol de agentes que cooperan, cada uno con su propia presentación, abstracción y control, donde solo los controles hablan entre sí.
- [Arquitectura de microkernel](arquitectura-de-microkernel/): Mantén un núcleo pequeño y estable que ofrezca solo los mecanismos esenciales, y entrega las funcionalidades como módulos plug-in que el núcleo descubre, carga y llama mediante un contrato fijo.
- [Reflexión](reflexión/): Divide un sistema en un metanivel que describe su propia estructura y comportamiento y un nivel base que consulta esa descripción, para que el sistema pueda cambiarse a sí mismo en tiempo de ejecución mediante un protocolo definido.
- [Arquitectura hexagonal](arquitectura-hexagonal/): Pon la lógica de la aplicación en el centro, deja que hable con el mundo exterior solo a través de los puertos que ella define, y conecta cada tecnología a un puerto con un adaptador reemplazable.
- [Arquitectura de cebolla](arquitectura-de-cebolla/): Organiza una aplicación en anillos concéntricos con el modelo de dominio en el centro, donde cada anillo solo puede depender de anillos más cercanos al centro y la infraestructura vive en el exterior.
- [Arquitectura limpia](arquitectura-limpia/): Organiza un sistema como círculos concéntricos de entidades, casos de uso, adaptadores de interfaz y frameworks, con las dependencias del código fuente apuntando solo hacia dentro para que las reglas de negocio nunca dependan de los detalles de entrega o de almacenamiento.
- [Arquitectura dirigida por eventos](arquitectura-dirigida-por-eventos/): Construye un sistema a partir de componentes que anuncian como eventos hechos sobre lo que ocurrió y reaccionan a los eventos de otros componentes, en lugar de llamarse directamente entre sí.
- [Arquitectura orientada a servicios](arquitectura-orientada-a-servicios/): Expón las capacidades de negocio de una organización como servicios reutilizables y descritos por contratos que las aplicaciones componen, normalmente mediante una infraestructura de integración compartida.
- [Arquitectura de microservicios](arquitectura-de-microservicios/): Construye una aplicación como un conjunto de servicios pequeños, cada uno dueño de una capacidad de negocio y de sus propios datos, que los equipos pueden desplegar de forma independiente.
- [Monolito modular](monolito-modular/): Despliega la aplicación como una sola unidad, pero divídela por dentro en módulos con fronteras firmes que son dueños de sus datos y que se hablan solo mediante interfaces públicas explícitas.
- [Arquitectura monolítica](arquitectura-monolítica/): Construye, prueba y despliega toda la aplicación como una sola unidad que corre en un solo proceso y normalmente comparte una base de datos.
- [Arquitectura sin servidor](arquitectura-sin-servidor/): Construye aplicaciones a partir de funciones de vida corta disparadas por eventos y de servicios totalmente gestionados, para que el proveedor de la nube opere, escale y cobre la infraestructura según el uso.
- [Arquitectura basada en espacios](arquitectura-basada-en-espacios/): Saca la base de datos central de la ruta de las solicitudes manteniendo los datos de trabajo en mallas replicadas en memoria dentro de muchas unidades de procesamiento idénticas, y escribe los cambios en la base de datos de forma asíncrona.
- [Arquitectura sin nada compartido](arquitectura-sin-nada-compartido/): Construye un sistema a partir de nodos independientes que tienen cada uno su propio procesador, memoria y almacenamiento, reparte los datos entre ellos y déjalos coordinarse solo intercambiando mensajes.
- [Arquitectura basada en celdas](arquitectura-basada-en-celdas/): Corre muchas copias completas e independientes de una carga de trabajo, llamadas celdas, cada una atendiendo a un subconjunto fijo de clientes detrás de un enrutador delgado, para que cualquier falla o despliegue defectuoso afecte solo a una celda.
- [Arquitectura de cortes verticales](arquitectura-de-cortes-verticales/): Organiza una aplicación alrededor de funcionalidades o solicitudes individuales, cada una un corte que es dueño de todo, desde el endpoint hasta el acceso a datos, en lugar de alrededor de capas técnicas horizontales.
- [Sistemas autocontenidos](sistemas-autocontenidos/): Divide una aplicación grande en un puñado de aplicaciones web autónomas, cada una dueña de punta a punta de un dominio de negocio con su propia interfaz de usuario, su lógica y sus datos, integradas sobre todo mediante enlaces y eventos asíncronos.
- [Entidad componente sistema](entidad-componente-sistema/): Modela una simulación como identificadores de entidad simples, componentes que solo contienen datos asociados a ellos y sistemas que ejecutan comportamiento sobre cada entidad que tenga cierto conjunto de componentes.
- [Motor de reglas](motor-de-reglas/): Mantén las reglas de negocio como datos que un motor pequeño y general evalúa contra un conjunto de hechos, en lugar de codificarlas de forma rígida como condicionales anidadas.
- [Segregación de responsabilidades de comandos y consultas](segregación-de-responsabilidades-de-comandos-y-consultas/): Usa un modelo para cambiar el estado y otro modelo separado, hecho a la medida, para leerlo, de modo que cada lado se pueda diseñar, almacenar y escalar para su propio trabajo.
- [Fuente de eventos](fuente-de-eventos/): Guarda cada cambio de una entidad como un evento inmutable en un log de solo agregado, y deriva el estado actual reproduciendo esos eventos.
- [Multitenencia](multitenencia/): Atiende a muchas organizaciones cliente desde un solo despliegue de una aplicación, compartiendo la infraestructura y manteniendo aislados los datos, la configuración y el rendimiento de cada inquilino.
- [Sistemas reactivos](sistemas-reactivos/): Construye sistemas a partir de componentes que se comunican con mensajes asíncronos, para que el conjunto siga respondiendo ante la carga y las fallas al ser resiliente, elástico y dirigido por mensajes.
- [Aplicación higuera estranguladora](aplicación-higuera-estranguladora/): Reemplaza un sistema heredado poco a poco, dirigiendo una capacidad a la vez a código nuevo detrás de un punto de entrada compartido, hasta que el sistema viejo pueda apagarse.

## Arquitectura de aplicaciones empresariales

Patrones para aplicaciones de negocio: lógica de dominio, mapeo de fuentes de datos, sesiones y presentación web.

- [Guion de transacción](guion-de-transacción/): Organiza la lógica de negocio como un procedimiento por cada solicitud de la persona usuaria, donde cada procedimiento lee datos, aplica las reglas y escribe los resultados dentro de una sola transacción.
- [Modelo de dominio](modelo-de-dominio/): Representa el negocio como una red de objetos que contienen tanto los datos como las reglas que los rigen, para que la lógica compleja viva junto a los conceptos a los que pertenece.
- [Módulo de tabla](módulo-de-tabla/): Pon la lógica de negocio de cada tabla de la base de datos en una clase que opera sobre todo un conjunto de registros con las filas de esa tabla, en lugar de un objeto por fila.
- [Capa de servicio](capa-de-servicio/): Define la frontera de la aplicación como un conjunto de operaciones que coordinan la lógica de dominio, las transacciones y los efectos secundarios, para que todos los clientes obtengan el mismo comportamiento.
- [Pasarela de datos de tabla](pasarela-de-datos-de-tabla/): Un objeto por cada tabla de la base de datos que contiene todo el SQL de esa tabla y ofrece métodos para buscar, insertar, actualizar y eliminar que reciben y devuelven datos simples.
- [Pasarela de datos de fila](pasarela-de-datos-de-fila/): Representa cada fila de la base de datos como un objeto cuyos campos reflejan las columnas y que sabe insertarse, actualizarse y eliminarse a sí mismo, con los buscadores en una clase aparte.
- [Registro activo](registro-activo/): Un objeto de dominio que envuelve una fila de la base de datos, contiene la lógica de negocio de esos datos y sabe cargarse, guardarse y eliminarse a sí mismo.
- [Mapeador de datos](mapeador-de-datos/): Una capa de objetos mapeadores que mueve datos entre los objetos de dominio y la base de datos, manteniendo a cada uno sin conocer al otro.
- [Unidad de trabajo](unidad-de-trabajo/): Lleva una lista de los objetos que una transacción de negocio crea, cambia y elimina, y luego escribe todos esos cambios en la base de datos juntos, de una sola vez.
- [Mapa de identidad](mapa-de-identidad/): Mantén por sesión un mapa de la identidad en la base de datos al objeto cargado, para que cada fila se cargue en exactamente un objeto y cada búsqueda devuelva ese mismo objeto.
- [Carga diferida](carga-diferida/): Carga un objeto sin algunos de sus datos relacionados, y trae esos datos de la base de datos solo cuando el código realmente los pide.
- [Campo de identidad](campo-de-identidad/): Guarda la clave primaria de la base de datos dentro de cada objeto en memoria, para que el objeto siempre sepa a qué fila pertenece.
- [Mapeo de clave foránea](mapeo-de-clave-foránea/): Mapea una referencia entre objetos a una columna de clave foránea en la tabla que hace la referencia, y mapea una colección a las claves foráneas que apuntan de regreso a su dueño.
- [Mapeo de tabla de asociación](mapeo-de-tabla-de-asociación/): Guarda una asociación muchos a muchos entre objetos como una tabla de vínculos aparte cuyas filas contienen una clave foránea hacia cada lado.
- [Mapeo dependiente](mapeo-dependiente/): Deja que el mapeador del dueño cargue y guarde una clase hija que no tiene identidad propia, para que la hija nunca necesite un mapeador, un campo de identidad ni un rastreo de cambios aparte.
- [Valor incrustado](valor-incrustado/): Guarda un objeto de valor pequeño, como una cantidad de dinero o un rango de fechas, como un conjunto de columnas en la tabla de su dueño en lugar de en una tabla propia.
- [LOB serializado](lob-serializado/): Guarda un grafo de objetos serializándolo en un solo objeto grande, de texto o binario, almacenado en una columna de la fila del dueño.
- [Herencia de tabla única](herencia-de-tabla-única/): Guarda todas las clases de una jerarquía de herencia en una sola tabla, con una columna por cada campo de cada clase y una columna de tipo que indica qué clase contiene una fila.
- [Herencia de tabla por clase](herencia-de-tabla-por-clase/): Mapea una jerarquía de herencia a tablas relacionales con una tabla por clase, cada una con solo los campos que declara esa clase, unidas por una clave primaria compartida.
- [Herencia de tabla concreta](herencia-de-tabla-concreta/): Mapea una jerarquía de herencia a tablas relacionales con una tabla autocontenida por clase concreta, cada una con todos los campos que tiene esa clase, incluidos los heredados.
- [Mapeo de metadatos](mapeo-de-metadatos/): Describe como datos la correspondencia entre los campos de los objetos y las columnas de la base de datos, y deja que un solo mapeador genérico lea esa descripción en lugar de escribir a mano código de mapeo para cada clase.
- [Objeto de consulta](objeto-de-consulta/): Representa una consulta a la base de datos como un objeto construido con términos del dominio, que luego puede traducirse a sí mismo a SQL o a otro lenguaje de consulta.
- [Repositorio](repositorio/): Dale al dominio una interfaz parecida a una colección para encontrar y guardar agregados, y oculta detrás de ella el código de mapeo y de consultas.
- [Controlador de página](controlador-de-página/): Maneja cada página o acción de un sitio web con su propio objeto controlador, que lee la solicitud, llama al dominio y elige la vista.
- [Controlador frontal](controlador-frontal/): Encauza cada solicitud web a través de un solo objeto manejador que realiza una vez el trabajo compartido y luego despacha al comando que maneja esa solicitud específica.
- [Controlador de aplicación](controlador-de-aplicación/): Centraliza la navegación entre pantallas y el flujo de la aplicación en un objeto que decide qué lógica de dominio ejecutar y qué vista mostrar después, según la solicitud y el estado actual de la interacción.
- [Vista de plantilla](vista-de-plantilla/): Genera la salida escribiendo la página como una plantilla estática con marcadores que se reemplazan por valores dinámicos cuando se solicita la página.
- [Vista de transformación](vista-de-transformación/): Genera la salida recorriendo los datos del dominio elemento por elemento y aplicando una regla de transformación a cada tipo de elemento, en lugar de llenar una plantilla con forma de página.
- [Vista en dos pasos](vista-en-dos-pasos/): Genera una página en dos etapas: primero convierte los datos del dominio en una pantalla lógica y neutral respecto a la presentación, y luego convierte esa pantalla lógica en la salida final con formato.
- [Fachada remota](fachada-remota/): Pon una interfaz de grano grueso frente a objetos de grano fino para que los clientes remotos puedan hacer trabajo útil en unas cuantas llamadas en lugar de muchas.
- [Objeto de transferencia de datos](objeto-de-transferencia-de-datos/): Transporta datos entre procesos en un solo objeto simple y serializable para que quien llama de forma remota obtenga todo lo que necesita en una sola llamada.
- [Estado de sesión en el cliente](estado-de-sesión-en-el-cliente/): Guarda el estado de sesión de una persona usuaria en el cliente, en cookies, URLs, campos ocultos o tokens, y envíalo de vuelta con cada solicitud para que el servidor se mantenga sin estado.
- [Estado de sesión en el servidor](estado-de-sesión-en-el-servidor/): Guarda el estado de sesión de una persona usuaria en el servidor, como un objeto serializado que se encuentra mediante un identificador de sesión que el cliente envía con cada solicitud.
- [Estado de sesión en la base de datos](estado-de-sesión-en-la-base-de-datos/): Guarda el estado de sesión de una persona usuaria como registros ordinarios en la base de datos de la aplicación, marcados como pendientes hasta que se confirma la transacción de negocio.
- [Pasarela](pasarela/): Envuelve el acceso a un sistema o recurso externo en un objeto cuya interfaz habla el lenguaje de tu aplicación, para que el resto del código nunca toque la API ajena.
- [Mapeador](mapeador/): Pon un objeto independiente entre dos subsistemas que deben intercambiar datos, para que cada uno pueda trabajar sin conocer al otro ni saber que el mapeador existe.
- [Supertipo de capa](supertipo-de-capa/): Dale a cada clase de una capa un tipo base común que contenga el comportamiento que todas comparten, como la identidad, el versionado o la recolección de eventos.
- [Interfaz separada](interfaz-separada/): Declara una interfaz en un paquete e impleméntala en otro, para que el código que usa la interfaz nunca dependa del paquete que la implementa.
- [Registro](registro/): Un objeto bien conocido que otros objetos usan para encontrar objetos y servicios comunes cuando pasarlos de forma explícita no es práctico.
- [Objeto de valor](objeto-de-valor/): Un objeto pequeño, normalmente inmutable, cuya igualdad se basa en los valores que contiene y no en su identidad, como un rango de fechas, una dirección de correo o una cantidad de dinero.
- [Dinero](dinero/): Representa un monto monetario como un objeto de valor que une una cantidad exacta con su moneda y es dueño de las reglas de aritmética, redondeo, asignación y formato.
- [Caso especial](caso-especial/): Representa un caso particular, como un cliente faltante, desconocido o borrado, con su propio objeto que implementa la misma interfaz y aporta un comportamiento sensato, para que quienes llaman dejen de verificarlo.
- [Stub de servicio](stub-de-servicio/): Reemplaza un servicio externo problemático por un sustituto simple dentro del proceso detrás de la misma interfaz, para que el desarrollo y las pruebas sean rápidos, baratos y predecibles.
- [Conjunto de registros](conjunto-de-registros/): Una representación en memoria de datos tabulares que se ve como el resultado de una consulta SQL, pero que puede pasarse de un lado a otro, editarse y volver a escribirse en la base de datos.
- [Bloqueo optimista fuera de línea](bloqueo-optimista-fuera-de-línea/): Detecta las ediciones en conflicto en una transacción de negocio de larga duración verificando, al confirmar, que los datos no hayan cambiado desde que los leíste, y revierte si cambiaron.
- [Bloqueo pesimista fuera de línea](bloqueo-pesimista-fuera-de-línea/): Previene los conflictos en una transacción de negocio de larga duración haciendo que una sesión adquiera un bloqueo sobre los datos antes de empezar a editarlos, para que solo una sesión a la vez pueda trabajar con ellos.
- [Bloqueo de grano grueso](bloqueo-de-grano-grueso/): Bloquea todo un grupo de objetos relacionados con un solo bloqueo, para que cambiar cualquier miembro del grupo implique adquirir o verificar ese único bloqueo.
- [Bloqueo implícito](bloqueo-implícito/): Deja que el framework o un supertipo de capa adquieran, verifiquen y liberen automáticamente los bloqueos fuera de línea, para que quienes desarrollan la aplicación no puedan olvidarse de bloquear.

## Integración empresarial

Patrones de mensajería para conectar aplicaciones mediante canales, enrutadores, traductores y extremos.

- [Transferencia de archivos](transferencia-de-archivos/): Integra aplicaciones haciendo que una escriba archivos en un formato y una ubicación acordados que otra lee y procesa según su propio calendario.
- [Base de datos compartida](base-de-datos-compartida/): Integra aplicaciones haciendo que lean y escriban en la misma base de datos, para que todas vean una sola copia consistente de los datos.
- [Invocación de procedimiento remoto](invocación-de-procedimiento-remoto/): Integra aplicaciones permitiendo que una llame a un procedimiento expuesto por otra y espere su resultado, como si la llamada fuera local.
- [Mensajería](mensajería/): Integra aplicaciones enviando mensajes pequeños y autocontenidos a través de canales administrados por un sistema de mensajería, para que emisores y receptores nunca tengan que estar disponibles al mismo tiempo.
- [Canal de mensajes](canal-de-mensajes/): Conecta una aplicación emisora con las aplicaciones receptoras mediante una tubería lógica con nombre en el sistema de mensajería, para que los emisores se dirijan a un canal en lugar de a un receptor.
- [Mensaje](mensaje/): Empaca los datos que una aplicación envía a otra como un registro autocontenido con un encabezado que entienden el sistema de mensajería y los receptores, y un cuerpo que interpreta el receptor.
- [Enrutador de mensajes](enrutador-de-mensajes/): Un filtro que lee cada mensaje entrante y lo reenvía, sin cambios, a exactamente uno de varios canales de salida elegido según un conjunto de condiciones.
- [Traductor de mensajes](traductor-de-mensajes/): Un filtro entre dos sistemas que convierte los mensajes de un formato de datos a otro para que las aplicaciones con modelos de datos distintos puedan intercambiarlos.
- [Extremo de mensajes](extremo-de-mensajes/): La parte de una aplicación que la conecta con un canal de mensajería, para que el resto del código envíe y reciba datos sin saber nada de mensajería.
- [Canal punto a punto](canal-punto-a-punto/): Un canal que entrega cada mensaje a exactamente un receptor, aunque estén escuchando varios receptores.
- [Canal de publicación-suscripción](canal-de-publicación-suscripción/): Un canal que entrega una copia de cada mensaje a cada suscriptor, para que un solo anuncio pueda llegar a cualquier número de receptores independientes.
- [Canal por tipo de datos](canal-por-tipo-de-datos/): Usa un canal separado para cada tipo de datos, para que cada receptor sepa qué tipo de mensaje recibirá sin tener que inspeccionarlo.
- [Canal de mensajes inválidos](canal-de-mensajes-inválidos/): Cuando un receptor recibe un mensaje que no puede entender, mueve el mensaje a un canal dedicado a los mensajes malos en lugar de descartarlo o atorarse con él.
- [Canal de mensajes muertos](canal-de-mensajes-muertos/): Cuando el sistema de mensajería no puede entregar un mensaje, mueve el mensaje a un canal dedicado en lugar de perderlo o reintentarlo para siempre.
- [Entrega garantizada](entrega-garantizada/): Persiste cada mensaje en cada salto hasta que el siguiente salto lo haya guardado de forma segura, para que una caída o un reinicio en cualquier punto del camino no pueda perderlo.
- [Adaptador de canal](adaptador-de-canal/): Conecta una aplicación que no sabe nada de mensajería con un sistema de mensajería colocando entre ellos un adaptador que convierte los datos y los eventos de la aplicación en mensajes, y los mensajes en llamadas a la aplicación.
- [Puente de mensajería](puente-de-mensajería/): Conecta dos sistemas de mensajería separados con un componente que consume mensajes de los canales de uno y los vuelve a publicar, sin cambios, en los canales correspondientes del otro.

## Seguridad

Patrones de autenticación, autorización, secretos, manejo de entradas y defensa en profundidad.

- [Mecanismo común mínimo](mecanismo-común-mínimo/): Minimiza los mecanismos que comparten varias personas usuarias y de los que todas dependen, porque cada mecanismo compartido es un camino por el que se puede filtrar información y un punto único en el que toda persona usuaria debe confiar.
- [Aceptabilidad psicológica](aceptabilidad-psicológica/): Diseña los mecanismos de seguridad para que el camino seguro sea el fácil y natural, y para que coincida con la forma en que las personas ya piensan en lo que quieren proteger.
- [Arquitectura de confianza cero](arquitectura-de-confianza-cero/): No concedas confianza implícita por la ubicación en la red; autentica y autoriza cada solicitud según su persona usuaria, su carga de trabajo y su dispositivo, con contexto actualizado y una política central.
- [Seguro por defecto](seguro-por-defecto/): Entrega software cuya configuración de fábrica ya sea segura, para que debilitar la seguridad requiera una decisión deliberada, visible y documentada, en lugar de que fortalecerla requiera trabajo extra.
- [Inicio de sesión único](inicio-de-sesión-único/): Permite que las personas se autentiquen una vez con un proveedor de identidad central y luego usen muchas aplicaciones sin iniciar sesión en cada una por separado.
- [Autorización delegada](autorización-delegada/): Permite que una persona usuaria le conceda a una aplicación de terceros acceso limitado y revocable a sus recursos en otro servicio sin entregarle su contraseña.
- [Control de acceso basado en roles](control-de-acceso-basado-en-roles/): Concede permisos a roles con nombre que reflejan funciones de trabajo, y luego asigna roles a las personas usuarias, para que el acceso siga lo que las personas hacen y no quiénes son.
- [Control de acceso basado en atributos](control-de-acceso-basado-en-atributos/): Decide cada solicitud de acceso evaluando políticas sobre los atributos del sujeto, el recurso, la acción y el entorno.
- [Control de acceso basado en relaciones](control-de-acceso-basado-en-relaciones/): Decide el acceso siguiendo las relaciones entre personas usuarias y objetos en un grafo, como dueño de, miembro de o carpeta padre de.
- [Punto de aplicación de políticas](punto-de-aplicación-de-políticas/): Pon un punto de control único e ineludible delante de los recursos protegidos que le pregunte a un punto de decisión separado si cada solicitud está permitida y haga cumplir la respuesta.
- [Seguridad basada en capacidades](seguridad-basada-en-capacidades/): Concede autoridad entregando referencias infalsificables que a la vez designan un recurso y llevan el derecho de usarlo, en lugar de verificar identidades contra listas de acceso.
- [Clave de API](clave-de-api/): Dale a cada programa que llama un secreto aleatorio largo que lo identifique en cada solicitud, guarda solo un hash de él, y asocia a esa identidad alcances, expiración y revocación.
- [Autenticación multifactor](autenticación-multifactor/): Exige pruebas de al menos dos tipos de evidencia independientes (algo que sabes, que tienes o que eres) antes de tratar un login como autenticado.
- [Hash de contraseñas con sal](hash-de-contraseñas-con-sal/): Guarda las contraseñas como la salida de una función hash lenta y que exige mucha memoria, calculada sobre la contraseña más una sal aleatoria única, nunca como texto plano ni como texto cifrado reversible.
- [TLS mutuo](tls-mutuo/): Haz que ambos extremos de una conexión TLS presenten y verifiquen certificados X.509, para que el servidor sepa qué carga de trabajo está llamando antes de leer un solo byte de la solicitud.
- [Gestión de secretos](gestión-de-secretos/): Mantén las credenciales, las llaves y los tokens fuera del código y de la configuración guardándolos en un servicio dedicado, con control de acceso y auditado, que se los entrega en tiempo de ejecución a las cargas de trabajo autorizadas y los rota.
- [Cifrado de sobre](cifrado-de-sobre/): Cifra los datos con una llave de datos nueva, cifra esa llave de datos con una llave maestra que nunca sale de un servicio de gestión de llaves, y guarda la llave envuelta junto al texto cifrado.
- [Tokenización](tokenización/): Reemplaza un valor sensible, como un número de tarjeta, con un token sustituto sin significado, y guarda el valor real en una sola bóveda muy vigilada que solo pocos llamadores pueden consultar.
- [Validación de entradas](validación-de-entradas/): Verifica cada dato que cruza una frontera de confianza contra una descripción estricta y positiva de lo que está permitido, y rechaza todo lo demás antes de que tu código actúe sobre él.
- [Codificación de salidas](codificación-de-salidas/): Codifica los datos no confiables para el contexto exacto en el que se escriben (texto HTML, atributo, URL, JavaScript, CSS) en el momento de la salida, para que un intérprete solo pueda tratarlos como datos.
- [Consulta parametrizada](consulta-parametrizada/): Envía a la base de datos la sentencia SQL y sus datos por separado, con marcadores de posición en la sentencia, para que los valores proporcionados por las personas usuarias nunca se puedan interpretar como SQL.
- [Caja de arena](caja-de-arena/): Ejecuta el código no confiable o riesgoso dentro de un entorno confinado cuyo acceso a archivos, red, llamadas al sistema, memoria y tiempo está limitado, para que, haga lo que haga, el daño se quede dentro de la caja.
- [Separación de privilegios de procesos](separación-de-privilegios-de-procesos/): Divide un programa en una parte privilegiada pequeña que hace solo las operaciones que necesitan privilegios y una parte sin privilegios más grande que maneja la entrada no confiable, conectadas por una interfaz estrecha y validada.
- [Modelado de amenazas](modelado-de-amenazas/): Antes de construir o cambiar un sistema, traza cómo se mueven los datos por él, pregúntate de forma sistemática qué puede salir mal y decide qué vas a hacer con cada amenaza.
- [Pista de auditoría](pista-de-auditoría/): Registra quién hizo qué, sobre qué recurso, cuándo, desde dónde y por qué, en un log de solo anexado, que evidencie la manipulación y que se mantenga separado de los datos que describe.

## Pruebas

Patrones para escribir pruebas rápidas, confiables y legibles que valga la pena mantener.

- [Preparar-actuar-afirmar](preparar-actuar-afirmar/): Organiza cada prueba en tres bloques visibles, preparar la situación, hacer la única cosa que se prueba y verificar el resultado, para que cualquier persona que la lea vea de un vistazo qué se está probando.
- [Dado-cuando-entonces](dado-cuando-entonces/): Describe cada comportamiento como un escenario con un contexto inicial, un evento y resultados esperados, escrito en el lenguaje del negocio para que las mismas oraciones sirvan como requisito, conversación y prueba.
- [Prueba en cuatro fases](prueba-en-cuatro-fases/): Estructura cada prueba como preparación, ejercicio, verificación y desmontaje, para que el fixture se construya y destruya de forma deliberada y cada prueba deje el mundo exactamente como lo encontró.
- [Doble de prueba](doble-de-prueba/): Reemplaza a un colaborador real del código que se prueba por un objeto sustituto construido para la prueba, para que puedas controlar sus entradas, observar sus salidas y mantener la prueba rápida y determinista.
- [Objeto simulado](objeto-simulado/): Reemplaza a un colaborador por un objeto al que se le dice de antemano qué llamadas esperar y que hace fallar la prueba cuando el código que se prueba no hace exactamente esas llamadas.
- [Stub de prueba](stub-de-prueba/): Reemplaza a un colaborador por un objeto que devuelve respuestas predefinidas, para que una prueba pueda poner el código que se prueba en cualquier situación, incluidos los errores, sin tocar la dependencia real.
- [Objeto falso](objeto-falso/): Reemplaza en las pruebas una dependencia pesada por una implementación pequeña y funcional de la misma interfaz, como un repositorio en memoria, que se comporta de forma consistente sin el costo ni los efectos secundarios de lo real.
- [Espía de prueba](espía-de-prueba/): Sustituye a una dependencia, registra cada llamada que le hace el código que se prueba y deja que la prueba inspeccione esas llamadas después.
- [Objeto ficticio](objeto-ficticio/): Pasa un objeto de relleno que el código que se prueba nunca usa, solo para satisfacer una lista de parámetros o un constructor, para que la prueba siga siendo corta y diga con claridad qué no importa.
- [Fixture nuevo](fixture-nuevo/): Dale a cada prueba su propio fixture recién construido, usado una vez y desechado, para que ninguna prueba pueda ver ni alterar el estado que dejó otra prueba.
- [Fixture compartido](fixture-compartido/): Construye una sola vez un fixture de prueba caro y reutilízalo en muchas pruebas, aceptando el riesgo de que las pruebas se afecten entre sí a cambio de una suite más rápida.
- [Madre de objetos](madre-de-objetos/): Reúne en una sola fábrica que cualquier prueba puede llamar la creación de objetos de prueba ya hechos y con nombre (como "un cliente leal" o "una factura vencida").
- [Constructor de datos de prueba](constructor-de-datos-de-prueba/): Construye los objetos que necesita una prueba con un pequeño constructor que da valores predeterminados seguros, para que cada prueba declare solo los valores que le importan.
- [Aserción personalizada](aserción-personalizada/): Envuelve una verificación recurrente y propia del dominio en una función de aserción con nombre que declara la expectativa en una línea y explica las fallas en términos del dominio.
- [Prueba parametrizada](prueba-parametrizada/): Escribe un solo cuerpo de prueba y córrelo contra una tabla de entradas y salidas esperadas, para que cada caso nuevo sea una fila de datos en lugar de una copia de la prueba.
- [Objeto de página](objeto-de-página/): Envuelve una página o un componente importante de la interfaz en un objeto con una API propia de la aplicación, para que las pruebas describan lo que una persona usuaria hace y ve en lugar de cómo encontrar los elementos.
- [Patrón Screenplay](patrón-screenplay/): Modela las pruebas de aceptación automatizadas como actores que usan habilidades para realizar tareas y hacer preguntas, para que las pruebas describan los objetivos de las personas usuarias y escalen más allá de los objetos de página.
- [Objeto humilde](objeto-humilde/): Saca la lógica del código que es difícil de probar (interfaz, temporizadores, callbacks de frameworks, E/S) y llévala a un componente separado y fácil de probar, dejando atrás una capa delgada demasiado simple para necesitar pruebas.
- [Costura](costura/): Un lugar donde puedes cambiar lo que hace un fragmento de código sin editar el código en ese lugar, que se usa para poner bajo prueba el código heredado.
- [Método brote](método-brote/): Escribe el comportamiento nuevo como un método nuevo y completamente probado y llámalo desde el código heredado sin pruebas, en lugar de mezclar lógica nueva en el método viejo.
- [Método envolvente](método-envolvente/): Agrega comportamiento que debe correr antes o después de un método existente renombrando el método viejo y envolviéndolo en uno nuevo con el nombre original.
- [Prueba de caracterización](prueba-de-caracterización/): Una prueba que registra lo que hace hoy el código existente, esté bien o mal, para que puedas cambiar el código y notar cualquier comportamiento que no quisiste cambiar.
- [Pruebas de aprobación](pruebas-de-aprobación/): Verifica una salida completa contra una copia aprobada previamente que se guarda junto a la prueba, y deja que una persona apruebe los cambios revisando una diferencia en lugar de escribir aserciones.
- [Pruebas basadas en propiedades](pruebas-basadas-en-propiedades/): Enuncia reglas generales que tu código siempre debe cumplir, y deja que una herramienta genere cientos de entradas aleatorias para intentar romperlas, reduciendo cualquier falla a un ejemplo mínimo.
- [Pruebas de mutación](pruebas-de-mutación/): Juzga una suite de pruebas sembrando bugs pequeños y deliberados en el código y verificando si las pruebas los notan.
- [Pruebas de fuzzing](pruebas-de-fuzzing/): Alimenta un programa con grandes volúmenes de entradas generadas automáticamente, malformadas o inesperadas, y vigila las caídas, los cuelgues y los invariantes rotos.
- [Pirámide de pruebas](pirámide-de-pruebas/): Equilibra una suite de pruebas automatizadas con muchas pruebas unitarias rápidas y enfocadas, menos pruebas de integración y solo un puñado de pruebas lentas de extremo a extremo.
- [Desarrollo guiado por pruebas](desarrollo-guiado-por-pruebas/): Escribe una prueba pequeña que falla antes del código que la hace pasar, y luego limpia el diseño, en ciclos cortos y repetidos.
- [Desarrollo guiado por el comportamiento](desarrollo-guiado-por-el-comportamiento/): Pónganse de acuerdo sobre el comportamiento del software mediante ejemplos concretos escritos en el lenguaje del negocio, y luego automaticen esos ejemplos como especificaciones ejecutables.
- [Prueba hermética](prueba-hermética/): Haz que cada prueba lleve consigo todo aquello de lo que depende, para que dé el mismo resultado en cualquier máquina, en cualquier momento y en cualquier orden.
- [Virtualización de servicios](virtualización-de-servicios/): Reemplaza una dependencia real con una simulación a nivel de red que habla su protocolo, para que puedas probar contra ella cuando la real no está disponible, es costosa o es imposible de dirigir.
- [Prueba de humo](prueba-de-humo/): Corre un conjunto pequeño y rápido de verificaciones justo después de un build o un despliegue que responda una sola pregunta, "¿esto funciona en lo fundamental?", antes de que alguien le dedique más tiempo.
- [Ingeniería del caos](ingeniería-del-caos/): Corre experimentos cuidadosos y controlados que inyectan fallas del mundo real en un sistema en ejecución para descubrir si de verdad las resiste, antes de que una caída lo descubra por ti.

## Interfaz de usuario

Patrones para estructurar aplicaciones interactivas y separar la presentación de la lógica.

- [Modelo-vista-controlador](modelo-vista-controlador/): Divide una aplicación interactiva en un modelo que guarda los datos y las reglas, vistas que los muestran y controladores que convierten la entrada de las personas usuarias en operaciones sobre el modelo.
- [Modelo-vista-presentador](modelo-vista-presentador/): Saca la lógica de presentación de la vista y ponla en un presentador que reacciona a los eventos de la vista, trabaja con el modelo y le dice a la vista qué mostrar a través de una interfaz.
- [Modelo-vista-modelo de vista](modelo-vista-modelo-de-vista/): Pon el estado y el comportamiento de una pantalla en un modelo de vista que no sabe nada de la vista, y deja que un mecanismo de enlace de datos mantenga sincronizados la vista y el modelo de vista.
- [Modelo-vista-actualización](modelo-vista-actualización/): Describe una interfaz como estado inmutable, una función de vista pura que lo dibuja y una función de actualización pura que convierte mensajes en el siguiente estado, con los efectos secundarios devueltos como datos.
- [Modelo de presentación](modelo-de-presentación/): Representa el estado y el comportamiento de una pantalla en una clase independiente de cualquier toolkit de interfaz de usuario, y mantén la vista real como una capa delgada que se sincroniza con ella.
- [Vista pasiva](vista-pasiva/): Haz de la vista un conjunto de widgets sin ninguna lógica, y deja que un presentador lea la entrada de ella y escriba en ella cada valor y cada estado, para que todo el comportamiento de la pantalla se pueda probar sin la vista.
- [Flux](flux/): Pasa cada cambio del estado del lado del cliente por un único despachador como un objeto de acción simple, para que los datos fluyan en una sola dirección de las acciones a los almacenes y a las vistas.
