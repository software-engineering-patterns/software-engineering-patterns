# Patrones

Este es el catálogo completo: 537 entradas en 18 categorías. Cada entrada es un patrón, un principio, un antipatrón, un olor de código o una refactorización, y cada una tiene su propia página con una explicación, un ejemplo en TypeScript, orientación sobre cuándo usarla y cuándo no usarla, y referencias.

## Categorías

- [Diseño orientado a objetos](#diseño-orientado-a-objetos) (50)
- [GRASP](#grasp) (9)
- [Principios](#principios) (30)
- [Arquitectura de software](#arquitectura-de-software) (30)
- [Arquitectura de aplicaciones empresariales](#arquitectura-de-aplicaciones-empresariales) (48)
- [Integración empresarial](#integración-empresarial) (64)
- [Sistemas distribuidos](#sistemas-distribuidos) (40)
- [Resiliencia](#resiliencia) (26)
- [Diseño en la nube](#diseño-en-la-nube) (29)
- [Microservicios](#microservicios) (3)
- [Seguridad](#seguridad) (25)
- [Pruebas](#pruebas) (33)
- [Interfaz de usuario](#interfaz-de-usuario) (24)
- [Diseño de API](#diseño-de-api) (14)
- [DevOps y entrega](#devops-y-entrega) (34)
- [Organización](#organización) (33)
- [IA y aprendizaje automático](#ia-y-aprendizaje-automático) (38)
- [Antipatrones](#antipatrones) (7)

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
- [Bus de mensajes](bus-de-mensajes/): Dale a un conjunto de aplicaciones una columna vertebral de mensajería compartida, un modelo de datos común y un conjunto común de comandos y eventos, para que cualquiera de ellas pueda agregarse o quitarse sin que las demás lo noten.
- [Mensaje de comando](mensaje-de-comando/): Un mensaje que le pide a un receptor específico que realice una acción, y que lleva el nombre de la operación y sus argumentos.
- [Mensaje de documento](mensaje-de-documento/): Un mensaje que transfiere una estructura de datos autocontenida entre aplicaciones y deja al receptor la decisión de qué hacer con ella.
- [Mensaje de evento](mensaje-de-evento/): Un mensaje que anuncia que algo pasó, para que cualquier aplicación interesada pueda reaccionar, sin que el emisor le pida a nadie que haga nada.
- [Solicitud-respuesta](solicitud-respuesta/): Obtén una respuesta sobre mensajería de un solo sentido enviando una solicitud por un canal y recibiendo la respuesta por un canal de respuesta separado.
- [Dirección de retorno](dirección-de-retorno/): El mensaje de solicitud lleva la dirección del canal a donde debe ir la respuesta, para que un respondedor pueda contestarle a cualquier solicitante sin conocerlo de antemano.
- [Identificador de correlación](identificador-de-correlación/): Cada respuesta o mensaje de seguimiento lleva un identificador que lo liga a la solicitud o a la conversación a la que pertenece, para que el receptor pueda emparejarlos.
- [Secuencia de mensajes](secuencia-de-mensajes/): Envía una carga lógica grande como una serie numerada de mensajes que el receptor puede reconocer, ordenar y volver a armar.
- [Expiración de mensajes](expiración-de-mensajes/): Marca un mensaje con la hora después de la cual ya no es útil, para que el sistema de mensajería o el receptor lo descarte en lugar de actuar sobre datos obsoletos.
- [Indicador de formato](indicador-de-formato/): Pon en cada mensaje un campo que diga qué formato o versión usa, para que los receptores puedan analizarlo correctamente mientras el formato evoluciona.
- [Enrutador basado en contenido](enrutador-basado-en-contenido/): Inspecciona cada mensaje y envíalo a exactamente uno de varios canales de salida según lo que contiene el mensaje.
- [Filtro de mensajes](filtro-de-mensajes/): Deja pasar solo los mensajes que le importan a un receptor y descarta el resto, según criterios aplicados a cada mensaje.
- [Enrutador dinámico](enrutador-dinámico/): Un enrutador cuyas reglas de enrutamiento se construyen y cambian en tiempo de ejecución mediante mensajes de control que envían los propios destinos.
- [Lista de destinatarios](lista-de-destinatarios/): Calcula el conjunto de destinatarios interesados para cada mensaje y luego envía una copia del mensaje a cada uno de ellos.
- [Divisor](divisor/): Rompe un mensaje que contiene varios elementos en una serie de mensajes más pequeños, uno por elemento, para que cada uno pueda procesarse por separado.
- [Agregador](agregador/): Reúne los mensajes relacionados, decide cuándo el conjunto está completo y los combina en un solo mensaje.
- [Resecuenciador](resecuenciador/): Retiene en un búfer los mensajes que llegan fuera de orden y los libera en su secuencia correcta.
- [Procesador de mensajes compuesto](procesador-de-mensajes-compuesto/): Procesa un mensaje compuesto dividiéndolo en partes, enrutando cada parte al procesador que la maneja y agregando los resultados en una sola respuesta.
- [Dispersión-recolección](dispersión-recolección/): Envía la misma solicitud a varios destinatarios en paralelo y luego reúne sus respuestas y las combina en una sola respuesta.
- [Hoja de ruta](hoja-de-ruta/): Adjunta al propio mensaje la lista de pasos de procesamiento, para que cada paso haga su trabajo y reenvíe el mensaje al siguiente paso indicado en la hoja.
- [Gestor de procesos](gestor-de-procesos/): Coordina un proceso de varios pasos dirigido por mensajes desde un componente con estado que recibe cada resultado intermedio y decide qué mensaje enviar después.
- [Intermediario de mensajes](intermediario-de-mensajes/): Enruta mensajes entre muchas aplicaciones a través de un centro único que recibe cada mensaje, determina sus destinos, lo traduce cuando hace falta y lo reenvía.
- [Envoltura de sobre](envoltura-de-sobre/): Envuelve los datos de la aplicación en un sobre que lleva los encabezados, la codificación y la seguridad que requiere la infraestructura de mensajería, y vuelve a desenvolverlos antes de que la aplicación receptora los vea.
- [Enriquecedor de contenido](enriquecedor-de-contenido/): Agrega los datos que un receptor necesita pero que el emisor no tiene, buscándolos, calculándolos o tomándolos del entorno mientras el mensaje está en tránsito.
- [Filtro de contenido](filtro-de-contenido/): Quita de cada mensaje los datos que un receptor no necesita y simplifica su estructura, para que el receptor obtenga solo lo que debería ver.
- [Comprobante de reclamo](comprobante-de-reclamo/): Guarda la carga grande de un mensaje en un almacenamiento externo, envía solo una pequeña referencia por el sistema de mensajería y deja que el receptor canjee la referencia cuando necesite los datos.
- [Normalizador](normalizador/): Enruta cada mensaje entrante a un traductor elegido según su formato, para que los mensajes semánticamente equivalentes que llegan con formas distintas salgan todos en un formato común.
- [Modelo de datos canónico](modelo-de-datos-canónico/): Define un formato de datos independiente de cualquier aplicación para los mensajes que intercambian los sistemas, para que cada sistema traduzca solo hacia y desde ese formato en lugar de hacia el formato de cada uno de los demás sistemas.
- [Pasarela de mensajería](pasarela-de-mensajería/): Envuelve todo el código específico de la mensajería detrás de una interfaz pequeña y específica del dominio, para que el resto de la aplicación llame métodos comunes y nunca toque canales, mensajes ni correlación.
- [Mapeador de mensajería](mapeador-de-mensajería/): Mueve los datos entre los objetos de dominio y los mensajes en un mapeador separado, para que ni el modelo de dominio ni la infraestructura de mensajería sepan del otro.
- [Cliente transaccional](cliente-transaccional/): Hace transaccional la sesión de un cliente con el sistema de mensajería, para que un grupo de envíos y recepciones, y a veces trabajo de base de datos, surtan efecto todos o ninguno.
- [Consumidor por sondeo](consumidor-por-sondeo/): Un receptor que le pide al canal el siguiente mensaje cuando está listo, para que el consumidor controle el ritmo del consumo.
- [Consumidor dirigido por eventos](consumidor-dirigido-por-eventos/): Un receptor al que el sistema de mensajería invoca mediante un callback en cuanto llega un mensaje, para que la aplicación nunca tenga que pedir.
- [Consumidores en competencia](consumidores-en-competencia/): Ejecuta varios consumidores sobre el mismo canal punto a punto para que compartan el trabajo, y cada mensaje lo procese solo uno de ellos.
- [Despachador de mensajes](despachador-de-mensajes/): Un consumidor recibe los mensajes de un canal y le entrega cada uno a un ejecutor, para que muchos ejecutores puedan trabajar de forma coordinada detrás de un solo extremo.
- [Consumidor selectivo](consumidor-selectivo/): Un consumidor que declara criterios sobre las propiedades de los mensajes para que el sistema de mensajería le entregue solo los mensajes que quiere de un canal compartido.
- [Suscriptor duradero](suscriptor-duradero/): Una suscripción que el sistema de mensajería mantiene viva mientras el suscriptor está desconectado, guardando los mensajes publicados y entregándolos cuando se vuelve a conectar.
- [Receptor idempotente](receptor-idempotente/): Diseña un receptor de mensajes para que procesar el mismo mensaje dos veces tenga el mismo efecto que procesarlo una vez.
- [Activador de servicios](activador-de-servicios/): Un extremo de mensajería delgado que recibe un mensaje, lo convierte en una llamada común a un servicio de la aplicación y devuelve cualquier resultado como respuesta.
- [Bus de control](bus-de-control/): Gestiona un sistema de mensajería distribuido enviando comandos y reuniendo estatus por canales de control dedicados que corren junto al flujo de mensajes de la aplicación.
- [Desvío](desvío/): Un enrutador conmutable que, cuando se activa mediante un canal de control, envía los mensajes por pasos extra como validación, logging o depuración antes de que sigan hacia su destino normal.
- [Escucha de línea](escucha-de-línea/): Copia cada mensaje de un canal a un segundo canal para su inspección, sin cambiar lo que recibe el receptor original.
- [Historial de mensajes](historial-de-mensajes/): Adjunta a cada mensaje una lista de cada componente por el que ha pasado, para que puedas rastrear, depurar y auditar su camino por un sistema débilmente acoplado.
- [Almacén de mensajes](almacén-de-mensajes/): Captura una copia de cada mensaje, o de las partes que te importan, en un almacén central que se puede consultar, sin hacer más lento ni acoplar el flujo de mensajes en vivo.
- [Proxy inteligente](proxy-inteligente/): Intercepta los mensajes de solicitud dirigidos a un servicio de solicitud-respuesta, cambia la dirección de retorno de quien solicita por la tuya y reenvía cada respuesta a donde debía llegar, para que puedas observar o ajustar el intercambio.
- [Mensaje de prueba](mensaje-de-prueba/): Inyecta en un flujo de mensajes en vivo mensajes marcados de forma especial con resultados esperados conocidos, y luego separa y revisa los resultados para comprobar que un componente sigue procesando correctamente.
- [Purgador de canales](purgador-de-canales/): Quita a propósito los mensajes no deseados o sobrantes de un canal, para que las pruebas empiecen limpias y un sistema reiniciado no procese trabajo obsoleto.

## Sistemas distribuidos

Patrones de replicación, consenso, particionamiento y coordinación entre máquinas que fallan de forma independiente.

- [Registro de escritura anticipada](registro-de-escritura-anticipada/): Registra cada cambio de estado de forma durable en un registro de solo anexado antes de aplicarlo, para que un proceso caído pueda reconstruir su estado reproduciendo el registro.
- [Registro segmentado](registro-segmentado/): Divide un registro que crece sin parar en una secuencia de archivos de segmento acotados, para que los datos viejos puedan borrarse un archivo a la vez y el arranque solo recorra el segmento más nuevo.
- [Marca de agua baja](marca-de-agua-baja/): Rastrea el índice más bajo del registro que alguien todavía necesita, y trata todo lo que esté por debajo como seguro de descartar.
- [Marca de agua alta](marca-de-agua-alta/): Rastrea el índice más alto del registro que un quórum de réplicas ha guardado, y trata como confirmadas y visibles solo las entradas hasta ese índice.
- [Líder y seguidores](líder-y-seguidores/): Haz que un nodo de un clúster acepte y ordene todas las actualizaciones, y que los demás nodos copien sus decisiones, para que el clúster mantenga una sola historia consistente.
- [Elección de líder](elección-de-líder/): Permite que un grupo de instancias intercambiables acuerde exactamente una de ellas para coordinar el trabajo compartido, y que elija automáticamente un reemplazo cuando falle.
- [Latido](latido/): Haz que cada nodo envíe un pequeño mensaje periódico a sus pares para que puedan distinguir un nodo vivo de uno muerto o inalcanzable según cuánto tiempo lleva en silencio.
- [Quórum](quórum/): Exige que un número mínimo de réplicas, elegido para que cualquier par de esos grupos se traslape, confirme una decisión antes de que el sistema la trate como tomada.
- [Reloj de generación](reloj-de-generación/): Numera cada periodo de liderazgo con una generación monotónicamente creciente, persístela y adjúntala a cada mensaje para que los nodos puedan rechazar las solicitudes de un líder que ya fue reemplazado.
- [Reloj de Lamport](reloj-de-lamport/): Ordena los eventos entre nodos con un contador lógico que cada nodo incrementa en cada evento y adelanta más allá de cualquier valor mayor que recibe, para que las causas siempre tengan marcas de tiempo menores que sus efectos.
- [Reloj lógico híbrido](reloj-lógico-híbrido/): Combina el reloj físico de un nodo con un contador al estilo de Lamport para que las marcas de tiempo se mantengan cerca de la hora de pared, nunca retrocedan y aun así ordenen la causa antes que el efecto entre nodos.
- [Vector de versiones](vector-de-versiones/): Adjunta a cada valor guardado un mapa de ID de réplica a contador de actualizaciones, para que comparar dos mapas te diga si una versión reemplaza a la otra o si se escribieron de forma concurrente y están en conflicto.
- [Diseminación por chismes](diseminación-por-chismes/): Difunde el estado del clúster haciendo que cada nodo intercambie periódicamente lo que sabe con unos cuantos pares elegidos al azar, para que la información llegue rápido a todos los nodos sin un difusor central.
- [Hashing consistente](hashing-consistente/): Mapea las claves y los servidores sobre el mismo anillo de hash para que agregar o quitar un servidor mueva solo las claves vecinas en lugar de reacomodar casi todo.
- [Confirmación en dos fases](confirmación-en-dos-fases/): Haz atómica una transacción que abarca varios recursos pidiendo primero a cada participante que se prepare y prometa, y luego diciéndoles a todos que confirmen solo si cada uno dijo que sí.
- [Registro replicado](registro-replicado/): Mantén sincronizados varios servidores haciendo que un líder anexe cada cambio a un registro, lo copie a los seguidores y aplique una entrada solo después de que una mayoría la haya guardado.
- [Paxos](paxos/): Permite que un grupo de servidores se ponga de acuerdo sobre un solo valor a pesar de caídas y mensajes perdidos, ejecutando dos fases basadas en quórum, preparar y aceptar, bajo números de boleta siempre crecientes.
- [Canal de un solo socket](canal-de-un-solo-socket/): Envía cada solicitud entre dos servidores por una sola conexión TCP de larga duración para que las solicitudes lleguen y se procesen en el orden en que se enviaron.
- [Canalización de solicitudes](canalización-de-solicitudes/): Envía varias solicitudes por una conexión sin esperar cada respuesta, para que los viajes de ida y vuelta por la red se traslapen en lugar de sumarse.
- [Lote de solicitudes](lote-de-solicitudes/): Combina muchas solicitudes pequeñas en un mensaje de red para que la sobrecarga por mensaje se pague una vez por lote en lugar de una vez por solicitud.
- [Cola de actualización singular](cola-de-actualización-singular/): Canaliza cada cambio a una pieza de estado a través de una cola que procesa un solo worker, para que las actualizaciones ocurran una a la vez, en orden, sin candados.
- [Lista de espera de solicitudes](lista-de-espera-de-solicitudes/): Estaciona una solicitud de cliente junto con la condición que espera, y complétala después cuando las respuestas de otros nodos satisfagan esa condición o venza un tiempo de espera.
- [Lecturas en seguidores](lecturas-en-seguidores/): Atiende las solicitudes de lectura desde las réplicas seguidoras en lugar del líder para repartir la carga y reducir la latencia, mientras controlas qué tan desactualizadas pueden estar las respuestas.
- [Valor versionado](valor-versionado/): Guarda cada actualización de una clave como un valor nuevo etiquetado con un número de versión, para que los lectores puedan ver estados pasados consistentes y los escritores puedan detectar actualizaciones en conflicto.
- [Particiones fijas](particiones-fijas/): Divide el espacio de claves desde el principio en un número fijo y generoso de particiones, asigna las claves a las particiones por hash y mueve particiones completas entre nodos a medida que cambia el clúster.
- [Particiones por rango de claves](particiones-por-rango-de-claves/): Particiona los datos por rangos contiguos y ordenados de claves para que los recorridos por rango sigan siendo eficientes, y divide o fusiona los rangos a medida que crecen, se encogen o se calientan.
- [Arrendamiento](arrendamiento/): Otorga a un nodo un derecho (propiedad, liderazgo, una copia en caché) que expira de forma automática después de un tiempo acotado a menos que quien lo tiene lo renueve, para que un titular caído o aislado nunca bloquee el sistema para siempre.
- [Vigilancia de estado](vigilancia-de-estado/): Permite que los clientes registren su interés en claves de un servidor de coordinación y reciban eventos de cambio por una conexión, reanudando desde la última revisión vista después de una desconexión en lugar de sondear.
- [Espera acotada por reloj](espera-acotada-por-reloj/): Usa relojes que reportan un intervalo de error acotado, y deja pasar esa incertidumbre antes de confirmar una escritura o atender una lectura, para que las marcas de tiempo de distintos nodos ordenen los eventos igual que el tiempo real.
- [Líder emergente](líder-emergente/): Ordena a los miembros del clúster por antigüedad y trata al miembro vivo más antiguo como líder, para que un líder surja de los datos de membresía compartidos sin ejecutar una elección explícita.
- [Replicación primario-réplica](replicación-primario-réplica/): Envía cada escritura a un nodo primario, que transmite sus cambios a réplicas de solo lectura que atienden las lecturas y están listas para la conmutación por error.
- [Replicación multilíder](replicación-multilíder/): Permite que varios nodos acepten escrituras de forma independiente y repliquen sus cambios entre sí de forma asíncrona, detectando y resolviendo los conflictos que resultan.
- [Replicación sin líder](replicación-sin-líder/): Permite que los clientes escriban y lean directamente en varias réplicas, sin líder, y usa quórums que se traslapan más reparación para que las copias sigan convergiendo.
- [Tipo de datos replicado libre de conflictos](tipo-de-datos-replicado-libre-de-conflictos/): Modela el estado replicado como un tipo de datos cuyas actualizaciones concurrentes siempre se fusionan en el mismo resultado, para que las réplicas puedan actualizar de forma independiente y aun así converger sin coordinación.
- [Candado distribuido](candado-distribuido/): Usa un servicio de candados compartido y tolerante a fallas para que solo un proceso entre muchas máquinas realice una pieza de trabajo dada a la vez.
- [Token de cercado](token-de-cercado/): Emite un número que crece de forma monotónica con cada concesión de candado o arrendamiento, y haz que el recurso protegido rechace cualquier solicitud que lleve un número menor que uno que ya haya visto.
- [Saga](saga/): Ejecuta una transacción de negocio que abarca varios servicios como una secuencia de transacciones locales, deshaciendo los pasos completados con acciones compensatorias cuando falla un paso posterior.
- [Bandeja de salida transaccional](bandeja-de-salida-transaccional/): Escribe los mensajes salientes en una tabla de bandeja de salida en la misma transacción de base de datos que el cambio de negocio, y luego publícalos en el broker desde esa tabla, para que el estado y los mensajes nunca estén en desacuerdo.
- [Bandeja de entrada transaccional](bandeja-de-entrada-transaccional/): Registra el ID de cada mensaje entrante en una tabla de bandeja de entrada en la misma transacción de base de datos que el cambio de estado que causa, para que los mensajes que se vuelven a entregar se detecten y se procesen solo una vez.
- [Transferencia de estado transportada por eventos](transferencia-de-estado-transportada-por-eventos/): Publica eventos que llevan el estado relevante completo de una entidad que cambió, para que los consumidores mantengan su propia copia local y nunca necesiten llamar de vuelta al servicio de origen.

## Resiliencia

Patrones que mantienen un sistema funcionando cuando sus dependencias son lentas, están sobrecargadas o fallan.

- [Interruptor automático](interruptor-automático/): Deja de llamar por un rato a una dependencia que está fallando, falla rápido en su lugar y sondea con cuidado antes de volver a confiar en ella.
- [Reintento](reintento/): Cuando una llamada falla por una razón que probablemente pasará, vuelve a intentarla un número acotado de veces, con un retraso, y solo si repetirla es seguro.
- [Retroceso exponencial con fluctuación](retroceso-exponencial-con-fluctuación/): Espera exponencialmente más entre reintentos sucesivos, con un tope máximo, y aleatoriza cada espera para que los clientes que fallaron juntos no reintenten juntos.
- [Tiempo de espera](tiempo-de-espera/): Pon un límite superior a cuánto tiempo puede esperar cualquier llamada una respuesta, y trata quedarse sin tiempo como una falla ordinaria que se puede manejar.
- [Mamparo](mamparo/): Divide los recursos en pools aislados para que una falla o una sobrecarga en una parte del sistema no pueda consumir los recursos que necesita cada una de las demás partes.
- [Limitación de tasa](limitación-de-tasa/): Limita cuántas solicitudes puede hacer cada cliente en un periodo dado, según una política declarada, y rechaza o retrasa el excedente.
- [Estrangulamiento](estrangulamiento/): Observa qué tan cargado está el sistema y regula el trabajo que aceptas en consecuencia, haciendo más lento, difiriendo, degradando o rechazando el trabajo de menor prioridad antes de que se acabe la capacidad.
- [Descarte de carga](descarte-de-carga/): Cuando un servicio rebasa su capacidad, rechaza algunas solicitudes pronto y de forma barata para que las solicitudes que sí acepta sigan teniendo éxito a tiempo.
- [Contrapresión](contrapresión/): Permite que un consumidor lento empuje de regreso a un productor rápido mediante búferes acotados y señales de demanda, para que el productor baje la velocidad en lugar de abrumarlo.
- [Alternativa de respaldo](alternativa-de-respaldo/): Cuando una operación falla, devuelve un resultado alternativo preparado, como un valor en caché, un valor predeterminado o un cálculo más simple, en lugar de propagar el error.
- [Degradación elegante](degradación-elegante/): Diseña el sistema para que mantenga funcionando sus funciones más importantes, con calidad o funcionalidades reducidas, cuando partes de él fallan o cuando se queda corto de capacidad.
- [Monitoreo de extremos de salud](monitoreo-de-extremos-de-salud/): Expón extremos dedicados que reporten si una instancia de servicio está viva y lista, para que los balanceadores de carga, los orquestadores y el monitoreo puedan actuar según su salud.
- [Transacción compensatoria](transacción-compensatoria/): Deshaz los efectos de los pasos que ya se confirmaron ejecutando operaciones nuevas que los revierten semánticamente, cuando una operación de varios pasos no puede revertirse de forma atómica.
- [Solicitudes de cobertura](solicitudes-de-cobertura/): Envía una solicitud a una réplica y, si no ha respondido dentro de una latencia típica, envía una copia a otra réplica y usa la que responda primero.
- [Propagación de plazos](propagación-de-plazos/): Fija un solo plazo donde una solicitud entra al sistema y pasa el tiempo restante junto con cada llamada posterior, para que ningún servicio siga trabajando en una respuesta que nadie está esperando.
- [Fusión de solicitudes](fusión-de-solicitudes/): Cuando muchos solicitantes piden lo mismo al mismo tiempo, haz una sola llamada al backend y comparte su resultado con todos ellos.
- [Estado estable](estado-estable/): Para cada mecanismo que acumula un recurso, como datos, registros, entradas de caché o archivos, construye un mecanismo correspondiente que lo recicle, para que el sistema pueda ejecutarse indefinidamente sin limpieza humana.
- [Negociación](negociación/): Permite que un servidor les diga a sus clientes, antes de que envíen trabajo, si puede tomar ese trabajo, para que quienes llaman esperen o vayan a otro lado en lugar de amontonarse sobre un servidor ocupado.
- [Déjalo fallar](déjalo-fallar/): Escribe los workers para el camino feliz, deja que fallen ruidosamente ante cualquier cosa inesperada y confía en un supervisor aislado para que los reinicie en un estado bueno conocido.
- [Árbol de supervisores](árbol-de-supervisores/): Organiza los procesos en una jerarquía donde cada supervisor vigila a sus hijos, los reinicia según una estrategia declarada cuando fallan y escala a su propio padre cuando los reinicios dejan de ayudar.
- [Temporizador de vigilancia](temporizador-de-vigilancia/): Ejecuta una cuenta regresiva que un componente sano debe reiniciar con regularidad; si la cuenta regresiva llega alguna vez a cero, supón que el componente está colgado y toma una acción correctiva, como reiniciarlo.
- [Nivelación de carga basada en colas](nivelación-de-carga-basada-en-colas/): Pon una cola durable entre los productores de trabajo y el servicio que lo hace, para que las ráfagas se acumulen en la cola y el servicio las vacíe a un ritmo constante que pueda sostener.
- [Estabilidad estática](estabilidad-estática/): Diseña un sistema para que, cuando falle una dependencia, siga haciendo exactamente lo que ya estaba haciendo, sin necesidad de hacer cambios, llamar a un plano de control o pasar a un modo especial de recuperación.
- [Fragmentación aleatoria](fragmentación-aleatoria/): Dale a cada cliente su propia combinación pequeña de workers, elegida de forma pseudoaleatoria de un pool compartido, para que un problema causado por un cliente afecte solo a los pocos otros cuyas combinaciones se traslapan por completo con la suya.
- [Conmutación por error](conmutación-por-error/): Mantén lista una copia redundante de un componente crítico, detecta cuando el activo falla y cambia el trabajo a la copia, asegurándote de que el viejo no pueda seguir actuando como si todavía estuviera a cargo.
- [Clave de idempotencia](clave-de-idempotencia/): El cliente adjunta una clave única a cada solicitud lógica para que el servidor pueda reconocer un reintento y devolver el resultado original en lugar de realizar la operación dos veces.

## Diseño en la nube

Patrones para construir, escalar y operar aplicaciones sobre infraestructura elástica en la nube.

- [Embajador](embajador/): Ejecuta un proceso auxiliar junto a tu servicio que haga de proxy de sus llamadas salientes a una dependencia remota, manejando los detalles de conexión como los reintentos, los tiempos de espera, el enrutamiento y las credenciales para que la aplicación no tenga que hacerlo.
- [Sidecar](sidecar/): Despliega un proceso de apoyo junto a cada instancia de una aplicación, compartiendo su ciclo de vida, su host y sus recursos, para que puedan agregarse capacidades transversales sin cambiar la propia aplicación.
- [Contenedor adaptador](contenedor-adaptador/): Ejecuta un contenedor auxiliar junto a una aplicación que traduzca las salidas idiosincráticas de la aplicación, como métricas, registros o señales de salud, a la interfaz estándar que espera el resto de la plataforma.
- [Solicitud-respuesta asíncrona](solicitud-respuesta-asíncrona/): Acepta de inmediato una solicitud de larga duración con una ubicación de estatus, haz el trabajo en segundo plano y deja que el cliente sondee esa ubicación hasta que el resultado esté listo.
- [Backends para frontends](backends-para-frontends/): Dale a cada tipo de interfaz de usuario su propio backend del lado del servidor, a cargo del equipo que construye esa interfaz, para que cada cliente reciba una API con la forma de sus pantallas en lugar de un compromiso compartido por todos.
- [Caché lateral](caché-lateral/): Deja que la aplicación revise primero una caché, cargue desde el almacén de datos ante un fallo y ponga el resultado en la caché, e invalide las entradas en caché cuando cambie los datos subyacentes.
- [Coreografía](coreografía/): Deja que cada servicio reaccione a los eventos de los demás y publique los suyos, para que un proceso de negocio surja de decisiones locales sin un coordinador central.
- [Orquestación](orquestación/): Pon a un coordinador a cargo de un proceso de varios pasos, para que le diga a cada servicio qué hacer, rastree el progreso y decida qué pasa después, incluida la compensación.
- [Consolidación de recursos de cómputo](consolidación-de-recursos-de-cómputo/): Ejecuta varias tareas o componentes en una sola unidad de cómputo cuando sus perfiles de recursos, escalamiento y ciclo de vida encajan, para elevar la utilización y reducir el costo y la carga operativa.
- [Sellos de despliegue](sellos-de-despliegue/): Despliega muchas copias independientes e idénticas de toda tu pila de aplicación, cada una atendiendo a un subconjunto de tenants o de tráfico, y enruta cada solicitud a su sello.
- [Configuración externalizada](configuración-externalizada/): Guarda fuera del artefacto desplegable los ajustes que varían entre entornos o cambian en tiempo de ejecución, y haz que la aplicación los lea de su entorno o de un almacén de configuración.
- [Identidad federada](identidad-federada/): Delega la autenticación de las personas usuarias a proveedores de identidad externos de confianza y acepta los claims firmados que emiten, en lugar de guardar y revisar credenciales en cada aplicación.
- [Guardián](guardián/): Pon un host dedicado y con privilegios mínimos frente a tus servicios de confianza que valide y sanee cada solicitud antes de pasarla, para que un borde comprometido no pueda alcanzar directamente tus llaves ni tus datos.
- [Agregación en la pasarela](agregación-en-la-pasarela/): Deja que una pasarela acepte una solicitud del cliente, la distribuya a varios servicios del backend y devuelva una sola respuesta combinada, para que los clientes dejen de pagar por muchos viajes de ida y vuelta.
- [Descarga en la pasarela](descarga-en-la-pasarela/): Saca de cada servicio los asuntos compartidos y especializados, como la terminación de TLS, la autenticación, la compresión y la limitación de tasa, y llévalos a una pasarela, para que los servicios puedan enfocarse en la lógica de negocio.
- [Enrutamiento en la pasarela](enrutamiento-en-la-pasarela/): Expón muchos servicios, o muchas versiones de un servicio, detrás de un solo extremo y deja que una pasarela enrute cada solicitud al backend correcto según su ruta, su host, sus encabezados u otros atributos.
- [Geodo](geodo/): Despliega copias completas de tu backend en varias regiones geográficas, cada una capaz de atender a cualquier persona usuaria y cualquier solicitud sobre datos replicados globalmente, y enruta a las personas usuarias al geodo sano más cercano.
- [Tabla de índices](tabla-de-índices/): Construye tus propios índices secundarios como tablas extra indexadas por los campos que consultas, para que un almacén de datos que solo busca por clave primaria pueda responder otras consultas de forma eficiente.
- [Vista materializada](vista-materializada/): Precalcula y guarda los datos que necesita una consulta, con la forma que necesita, para que las lecturas sigan siendo rápidas incluso cuando los datos de origen están dispersos o guardados en un formato incómodo de consultar.
- [Cola de prioridad](cola-de-prioridad/): Procesa los mensajes urgentes antes que los rutinarios dándoles una prioridad a las solicitudes y dejando que los consumidores tomen primero el trabajo de mayor prioridad.
- [Cuarentena](cuarentena/): Retén los artefactos de terceros, como paquetes, imágenes de contenedores e imágenes de sistema operativo, en un área aislada hasta que un proceso automatizado los verifique y los marque como seguros de usar.
- [Supervisor de agente programador](supervisor-de-agente-programador/): Coordina una operación distribuida de varios pasos con un programador que conduce los pasos, agentes que llaman a cada servicio remoto y un supervisor que detecta los pasos atorados o fallidos y los recupera.
- [Convoy secuencial](convoy-secuencial/): Procesa los mensajes relacionados estrictamente en orden, uno a la vez por grupo, mientras los distintos grupos se procesan en paralelo.
- [Fragmentación](fragmentación/): Divide un conjunto de datos grande de forma horizontal entre varias bases de datos independientes, llamadas fragmentos, para que el almacenamiento, el rendimiento y las fallas escalen con el número de fragmentos en lugar de con los límites de un solo servidor.
- [Alojamiento de contenido estático](alojamiento-de-contenido-estático/): Sirve los archivos que no cambian por solicitud (scripts, hojas de estilo, imágenes, descargas, sitios estáticos completos) directamente desde un almacenamiento de objetos y una red de distribución de contenido en lugar de desde tus servidores de aplicaciones.
- [Llave de valet](llave-de-valet/): Dale a un cliente un token o una URL firmada de vida corta y alcance estrecho para que pueda leer o escribir directamente un recurso específico en un servicio de almacenamiento, sin que tu aplicación retransmita los datos.
- [Escalado automático](escalado-automático/): Agrega y quita capacidad de cómputo de forma automática en respuesta a la demanda medida o prevista, dentro de los límites que fijes, para que el sistema siga respondiendo sin pagar por capacidad pico ociosa.
- [Malla de servicios](malla-de-servicios/): Una capa de infraestructura dedicada de proxies, gestionada por un plano de control central, que maneja el tráfico entre servicios (cifrado, identidad, reintentos, tiempos de espera, enrutamiento y telemetría) fuera del código de tu aplicación.
- [Aplicación de doce factores](aplicación-de-doce-factores/): Doce prácticas para construir servicios que se despliegan limpiamente en plataformas en la nube, manteniendo la configuración en el entorno, los procesos sin estado y desechables, los servicios de respaldo intercambiables y las compilaciones separadas de las publicaciones.

## Microservicios

Patrones para dividir, desplegar y operar un sistema como muchos servicios pequeños que se despliegan de forma independiente.

- [Base de datos por servicio](base-de-datos-por-servicio/): Dale a cada microservicio su propio almacén de datos privado que solo él puede leer y escribir, y comparte los datos solo mediante la API del servicio o sus eventos.
- [Pasarela de API](pasarela-de-api/): Pon un punto de entrada único frente a tus microservicios que enrute, componga y asegure las solicitudes de los clientes para que los clientes nunca hablen directamente con los servicios internos.
- [Registro de servicios](registro-de-servicios/): Mantén una base de datos viva de las instancias de los servicios y sus ubicaciones de red, para que los clientes y los enrutadores puedan encontrar instancias sanas en tiempo de ejecución.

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
- [Componentes contenedores y de presentación](componentes-contenedores-y-de-presentación/): Divide los componentes de interfaz en componentes de presentación que solo dibujan lo que reciben por props y componentes contenedores que obtienen datos, guardan estado y lo pasan hacia abajo.
- [Componente de orden superior](componente-de-orden-superior/): Una función que recibe un componente y devuelve un componente nuevo que lo envuelve, agregando datos, comportamiento o verificaciones sin cambiar el original.
- [Render props](render-props/): Un componente comparte su estado y su comportamiento llamando a una prop de función que devuelve el marcado que hay que dibujar, para que quien lo llama decida cómo se ve la salida.
- [Componentes compuestos](componentes-compuestos/): Un conjunto de componentes que funcionan juntos como un solo widget, compartiendo estado implícito a través de su padre para que quien los usa componga el marcado con libertad sin conectar ese estado a mano.
- [Proveedor](proveedor/): Coloca un valor en la parte de arriba de un subárbol de componentes para que cualquier descendiente pueda leerlo directamente, sin pasarlo por cada componente intermedio.
- [Microfrontends](microfrontends/): Divide un front end web en aplicaciones que se construyen y despliegan de forma independiente, cada una a cargo de un solo equipo de punta a punta, y compónlas en una sola experiencia en el navegador o en el servidor.
- [Arquitectura de islas](arquitectura-de-islas/): Dibuja una página como HTML estático en el servidor e hidrata solo las pequeñas regiones interactivas, cada una como una isla independiente, en lugar de arrancar una aplicación de JavaScript para toda la página.
- [Renderizado del lado del servidor](renderizado-del-lado-del-servidor/): Genera el HTML de una página en el servidor para cada petición, para que el navegador pueda mostrar contenido con sentido antes de ejecutar el JavaScript de la aplicación, o sin ejecutarlo.
- [Generación de sitios estáticos](generación-de-sitios-estáticos/): Dibuja cada página como archivos HTML simples en tiempo de build, y luego sirve esos archivos desde una CDN o un servidor de archivos sin ningún dibujado por petición.
- [Mejora progresiva](mejora-progresiva/): Construye una base que funcione para todos con HTML simple y viajes al servidor, y luego pon encima CSS y JavaScript como mejoras para los navegadores que los soportan.
- [Interfaz optimista](interfaz-optimista/): Muestra de inmediato el resultado esperado de una acción de la persona usuaria, envía la petición en segundo plano y concilia o revierte cuando el servidor responde.
- [Pantalla esqueleto](pantalla-esqueleto/): Mientras carga el contenido, muestra un contorno gris con la forma de la página que está por aparecer en lugar de un indicador de carga, y luego pon el contenido real en el mismo layout.
- [Lista virtualizada](lista-virtualizada/): Dibuja solo las filas de una lista larga que están dentro o cerca del área visible, y recíclalas conforme la persona usuaria se desplaza, para que el costo de la lista dependa del tamaño de la ventana y no del número de elementos.
- [Debounce y throttle](debounce-y-throttle/): Domestica las ráfagas de eventos ejecutando un manejador una sola vez después de que termina la ráfaga (debounce) o como mucho una vez por intervalo mientras dura (throttle).
- [Shell de aplicación](shell-de-aplicación/): Divide una aplicación web en un shell pequeño y guardado en caché (layout, navegación, scripts y estilos centrales) que carga al instante desde el dispositivo, y en contenido dinámico que se obtiene dentro de él.
- [Diseño atómico](diseño-atómico/): Construye interfaces a partir de una jerarquía de componentes (átomos, moléculas, organismos, plantillas y páginas) para que un sistema de diseño crezca desde partes pequeñas y reutilizables hasta pantallas completas.
- [Señales](señales/): Guarda el estado en celdas reactivas que registran quién las lee, para que los valores derivados y los efectos secundarios se recalculen automáticamente, y solo donde algo de verdad cambió.

## Diseño de API

Patrones para diseñar, evolucionar y operar interfaces de programación de aplicaciones.

- [Diseño orientado a recursos](diseño-orientado-a-recursos/): Modela una API como una jerarquía de recursos con nombre que se manipulan mediante un conjunto pequeño y uniforme de métodos estándar, en lugar de como una lista creciente de procedimientos hechos a la medida.
- [HATEOAS](hateoas/): Incluye en cada respuesta de la API enlaces a las siguientes acciones que se permiten en ese momento, para que los clientes naveguen y cambien de estado siguiendo los enlaces que da el servidor en lugar de construir ellos mismos las URLs y las reglas.
- [Paginación](paginación/): Devuelve una colección grande en páginas acotadas, con un token o un enlace que el cliente envía de vuelta para obtener la siguiente página, para que ninguna de las dos partes tenga que guardar todo el resultado a la vez.
- [Versionado de API](versionado-de-api/): Dale a una API un identificador de versión explícito para que los cambios incompatibles salgan bajo una versión nueva mientras los clientes existentes conservan el contrato contra el que fueron construidos.
- [Operación de larga duración](operación-de-larga-duración/): Cuando una petición inicia un trabajo que toma más de lo razonable para una llamada HTTP, devuelve de inmediato un recurso de operación y deja que el cliente lo consulte, lo espere o lo cancele hasta que reporte un resultado o un error.
- [Webhook](webhook/): Deja que los clientes registren una URL, y haz que el servidor le envíe una petición HTTP cada vez que ocurre un evento que les interesa, para que se enteren de los cambios sin consultar periódicamente.
- [Solicitud por lotes](solicitud-por-lotes/): Permite que un cliente envíe muchas operaciones del mismo tipo en una sola llamada a la API y reciba un resultado por cada operación.
- [Respuesta parcial](respuesta-parcial/): Deja que el cliente diga qué campos de un recurso necesita, y devuelve solo esos.
- [Solicitud condicional](solicitud-condicional/): Adjunta a una petición HTTP una precondición sobre la versión actual del recurso para que el servidor se salte las transferencias sin cambios y rechace las escrituras basadas en datos viejos.
- [Detalles del problema](detalles-del-problema/): Reporta los errores de una API HTTP en una sola forma JSON estándar y legible por máquinas, con una URI de tipo, un título, un estado, un detalle y campos de extensión opcionales.
- [Negociación de contenido](negociación-de-contenido/): Sirve distintas representaciones del mismo recurso, como JSON o CSV, inglés o alemán, desde una sola URI, eligiéndolas según lo que el cliente dice que acepta.
- [Deprecación de API](deprecación-de-api/): Retira una API, una versión, un endpoint o un campo mediante un proceso anunciado, legible por máquinas y medido, en lugar de simplemente apagarlo.
- [Federación de esquemas](federación-de-esquemas/): Permite que varios equipos sean dueños cada uno de una rebanada de un solo esquema GraphQL, y compone esas rebanadas en un solo grafo que un enrutador les sirve a los clientes como si fuera una sola API.
- [Diseño API primero](diseño-api-primero/): Diseña, revisa y publica el contrato legible por máquinas de una API antes de escribir el código que lo implementa o lo consume, y trata ese contrato como la fuente de verdad.

## DevOps y entrega

Patrones para construir, liberar, desplegar y monitorear software de forma continua y segura.

- [Integración continua](integración-continua/): Cada persona desarrolladora fusiona cambios pequeños en una línea principal compartida al menos una vez al día, y un build y una corrida de pruebas automatizados verifican cada fusión en cuestión de minutos.
- [Entrega continua](entrega-continua/): Mantén el software en un estado listo para entregarse en todo momento, para que poner cualquier build bueno en producción sea una decisión de negocio de bajo riesgo y de un solo botón.
- [Despliegue continuo](despliegue-continuo/): Cada cambio que pasa el pipeline automatizado llega a producción de forma automática, sin un paso de entrega humano, protegido por monitoreo y reversión automática.
- [Pipeline de despliegue](pipeline-de-despliegue/): Un camino automatizado y por etapas del commit a producción que construye un artefacto una sola vez y lo somete a verificaciones cada vez más caras, rechazándolo en la primera falla.
- [Desarrollo basado en el tronco](desarrollo-basado-en-el-tronco/): Todas las personas desarrolladoras integran cambios pequeños en una sola rama compartida, el tronco, al menos una vez al día, y evitan las ramas de larga vida, para que la base de código nunca se aleje mucho de un estado listo para entregarse.
- [Interruptor de funcionalidades](interruptor-de-funcionalidades/): Envuelve un camino de código en un interruptor de tiempo de ejecución para poder desplegar código sin lanzarlo, y encender o apagar un comportamiento para algunas o todas las personas usuarias sin un despliegue nuevo.
- [Despliegue azul-verde](despliegue-azul-verde/): Opera dos ambientes de producción idénticos, despliega la versión nueva en el que está inactivo y cambia todo el tráfico hacia él de una sola vez, manteniendo el viejo listo para una reversión instantánea.
- [Lanzamiento canario](lanzamiento-canario/): Despliega primero una versión nueva a una rebanada pequeña y monitoreada del tráfico de producción, compárala con la versión actual y amplía la exposición solo mientras las métricas sigan sanas.
- [Lanzamiento oscuro](lanzamiento-oscuro/): Corre un comportamiento nuevo del back end en producción sobre peticiones reales de las personas usuarias sin mostrarle sus resultados a nadie, para poder medir su carga, su rendimiento y su corrección antes del lanzamiento público.
- [Réplica de tráfico](réplica-de-tráfico/): Copia las peticiones de producción en vivo a una versión nueva de un servicio, descarta sus respuestas y compara su comportamiento con la versión actual, para poder probarla con tráfico real sin que las personas usuarias la vean nunca.
- [Despliegue gradual](despliegue-gradual/): Reemplaza las instancias de un servicio con la versión nueva unas cuantas a la vez, manteniendo el servicio arriba todo el tiempo, y detén el despliegue en cuanto las instancias nuevas fallen sus verificaciones de salud.
- [Pruebas A/B](pruebas-a-b/): Asigna al azar a las personas usuarias a la experiencia actual o a una variante, mide para cada grupo una métrica elegida de antemano y usa la estadística para decidir si la variante de verdad causó una mejora.
- [Infraestructura como código](infraestructura-como-código/): Define servidores, redes y servicios en la nube en archivos fuente bajo control de versiones que las herramientas aplican automáticamente, en lugar de configurarlos a mano.
- [Infraestructura inmutable](infraestructura-inmutable/): Nunca cambies un servidor en ejecución; construye una imagen nueva y probada para cada cambio y reemplaza los servidores viejos con servidores arrancados a partir de ella.
- [Servidor fénix](servidor-fénix/): Destruye los servidores con regularidad y reconstrúyelos a partir de sus definiciones, para que la deriva se borre y la capacidad de reconstruir se demuestre de forma continua.
- [GitOps](gitops/): Guarda en Git el estado deseado declarativo de un sistema y deja que agentes de software lo jalen de forma continua y reconcilien el sistema en ejecución para que coincida.
- [Políticas como código](políticas-como-código/): Escribe las reglas organizacionales de seguridad, cumplimiento y operación como código versionado y probado que las herramientas evalúan automáticamente contra los cambios y los sistemas en ejecución.
- [Compila una vez, despliega muchas](compila-una-vez-despliega-muchas/): Compila cada versión en un solo artefacto inmutable exactamente una vez, luego promueve ese mismo artefacto por cada ambiente, dando las diferencias entre ambientes como configuración en tiempo de ejecución.
- [Versionado semántico](versionado-semántico/): Codifica la promesa de compatibilidad de cada entrega en un número de versión MAJOR.MINOR.PATCH para que quienes consumen puedan actualizar de forma segura y automática.
- [Monorepositorio](monorepositorio/): Mantén muchos proyectos, bibliotecas y servicios en un solo repositorio bajo control de versiones con herramientas compartidas, para que los cambios que los atraviesan lleguen de forma atómica.
- [Rastreo distribuido](rastreo-distribuido/): Sigue cada petición a través de las fronteras entre servicios como un árbol de spans cronometrados que comparten un trace ID, para que puedas ver en qué se fue el tiempo y dónde falló.
- [Agregación de registros](agregación-de-registros/): Junta los logs de cada instancia de servicio en un almacén central y consultable para que puedas investigar el comportamiento de todo el sistema.
- [Registro estructurado](registro-estructurado/): Emite cada evento de log como un registro legible por máquinas con campos con nombre, nombres consistentes y contexto adjunto, en lugar de una oración en texto libre.
- [Métricas de aplicación](métricas-de-aplicación/): Instrumenta los servicios para registrar mediciones numéricas como conteos de peticiones, distribuciones de latencia y resultados del negocio, y agrégalas como series de tiempo para tableros y alertas.
- [Seguimiento de excepciones](seguimiento-de-excepciones/): Reporta cada excepción no manejada o inesperada a un servicio central que agrupa los duplicados, conserva el contexto necesario para depurarlas y le avisa al equipo dueño cuando algo nuevo se rompe.
- [Monitoreo sintético](monitoreo-sintético/): Corre transacciones con script contra tu sistema de producción de forma programada, desde fuera, para enterarte de que un recorrido de las personas usuarias está roto antes de que ellas te lo digan.
- [Objetivo de nivel de servicio](objetivo-de-nivel-de-servicio/): Fija un objetivo explícito y medible de qué tan confiable debe ser un servicio desde el punto de vista de sus personas usuarias, y usa ese objetivo para decidir cuándo va primero el trabajo de confiabilidad.
- [Presupuesto de errores](presupuesto-de-errores/): Trata la falta de confiabilidad que permite tu objetivo de nivel de servicio como un presupuesto que los equipos pueden gastar en cambios y riesgo, y acuerden por adelantado qué pasa cuando se agota.
- [Señales doradas](señales-doradas/): Monitorea cada servicio de cara a las personas usuarias mediante cuatro señales (latencia, tráfico, errores y saturación) para que los tableros y las alertas partan de lo que sienten las personas usuarias y no de las métricas que dé la casualidad que existan.
- [Manual de operaciones](manual-de-operaciones/): Escribe por adelantado los pasos concretos para diagnosticar y manejar una situación operativa específica, enlázalos desde la alerta que la señala y automatiza los pasos conforme se estabilizan.
- [Postmortem sin culpa](postmortem-sin-culpa/): Después de un incidente, escribe qué pasó y por qué tenía sentido en ese momento, enfocándote en los sistemas y las condiciones en lugar de en a quién culpar, y convierte las lecciones en acciones con seguimiento.
- [Comando de incidentes](comando-de-incidentes/): Durante un incidente grave, dale a una persona el trabajo explícito de coordinar la respuesta, separa ese trabajo de la corrección práctica y asigna otros roles claros para que muchas personas respondan como un solo equipo.
- [Día de simulacro](día-de-simulacro/): Programa un ejercicio ensayado en el que un equipo provoca o simula a propósito una falla y luego observa cómo responden el sistema y las personas, para encontrar debilidades antes de que lo haga un incidente real.
- [Documentación como código](documentación-como-código/): Escribe, revisa, prueba, versiona y publica la documentación con las mismas herramientas y el mismo flujo de trabajo que usas para el código, por lo general archivos de texto plano en el repositorio construidos por el pipeline de CI.

## Organización

Patrones de equipos, comunicación y formas de trabajo que moldean cómo se construye el software.

- [Ley de Conway](ley-de-conway/): Los sistemas que diseña una organización tienden a reflejar la estructura de comunicación de los equipos que los diseñan, así que las fronteras entre equipos se vuelven fronteras del software, lo planees o no.
- [Maniobra inversa de Conway](maniobra-inversa-de-conway/): Diseña la estructura de tus equipos para que coincida con la arquitectura de software que quieres, para que la ley de Conway jale el sistema hacia esa arquitectura en lugar de alejarlo de ella.
- [Equipo alineado al flujo](equipo-alineado-al-flujo/): Un equipo multifuncional y de larga vida alineado a un flujo de cambio del negocio, dueño de él desde la idea hasta producción y la operación con el menor número posible de entregas entre equipos.
- [Equipo de plataforma](equipo-de-plataforma/): Un equipo que construye y opera una plataforma interna como un producto, ofreciendo capacidades de autoservicio que permiten a los equipos alineados al flujo entregar sin una experiencia profunda en infraestructura.
- [Equipo habilitador](equipo-habilitador/): Un equipo pequeño de especialistas que ayuda a los equipos alineados al flujo a adquirir las capacidades que les faltan mediante acompañamiento y colaboración con tiempo acotado, y luego se retira en cuanto esos equipos son autosuficientes.
- [Equipo de subsistema complicado](equipo-de-subsistema-complicado/): Un equipo dueño de una parte del sistema que requiere un conocimiento especializado profundo, y que la expone mediante una interfaz sencilla para que los equipos alineados al flujo puedan usarla sin dominarla.
- [Equipo de dos pizzas](equipo-de-dos-pizzas/): Mantén cada equipo lo bastante pequeño para que dos pizzas lo alimenten, y dale la propiedad total de una parte bien definida del producto para que pueda avanzar sin pedir permiso.
- [Equipo de funcionalidad](equipo-de-funcionalidad/): Un equipo multifuncional y de larga vida que toma funcionalidades completas para el cliente y cambia cada componente que toca la funcionalidad, en lugar de ser dueño de un componente y esperar a los demás.
- [Equipo multifuncional](equipo-multifuncional/): Pon en un solo equipo todas las habilidades necesarias para convertir una idea en software funcionando y con soporte (producto, diseño, desarrollo, pruebas, operaciones), para que el trabajo fluya sin entregas a otros departamentos.
- [Programación en pareja](programación-en-pareja/): Dos desarrolladores trabajan en el mismo código al mismo tiempo, uno escribiendo y otro guiando, e intercambian los papeles seguido, para que el diseño, la revisión y el intercambio de conocimiento ocurran de forma continua en lugar de después.
- [Programación en grupo](programación-en-grupo/): Todo el equipo trabaja en lo mismo, al mismo tiempo, frente a una sola computadora, con una persona escribiendo y el resto navegando, rotando a quien escribe cada pocos minutos.
- [Revisión de código](revisión-de-código/): Haz que alguien distinto del autor examine cada cambio antes de fusionarlo, para encontrar defectos, compartir conocimiento y mantener coherente el código.
- [Propiedad colectiva del código](propiedad-colectiva-del-código/): Cualquier desarrollador del equipo puede cambiar cualquier parte del código, y todo el equipo responde por todo él.
- [El arquitecto también implementa](el-arquitecto-también-implementa/): Las personas que toman las decisiones de arquitectura también escriben código de producción, para que sus diseños sigan anclados en lo que el código realmente necesita.
- [Registro de decisiones de arquitectura](registro-de-decisiones-de-arquitectura/): Un documento corto, numerado e inmutable que registra una decisión de arquitectura significativa junto con su contexto y sus consecuencias.
- [Proceso de solicitud de comentarios](proceso-de-solicitud-de-comentarios/): Propón los cambios significativos como documentos escritos que cualquier persona afectada pueda leer y comentar durante un periodo fijo antes de tomar una decisión.
- [Función de aptitud de arquitectura](función-de-aptitud-de-arquitectura/): Una verificación automatizada y objetiva que te dice si el sistema todavía tiene una característica de arquitectura que te importa.
- [Esqueleto ambulante](esqueleto-ambulante/): Construye y despliega primero la rebanada de punta a punta más delgada posible de un sistema nuevo, conectando todas sus partes principales de arquitectura, antes de agregar funcionalidades reales.
- [Bala trazadora](bala-trazadora/): Construye primero un camino delgado y con calidad de producción a través de cada capa del sistema, mira dónde cae y ajusta tu puntería haciendo crecer ese código real.
- [Spike](spike/): Dedica una cantidad de tiempo corta y fija a escribir código desechable para responder una pregunta específica, para que un trabajo riesgoso o imposible de estimar se vuelva algo que puedas planear.
- [Producto mínimo viable](producto-mínimo-viable/): Construye lo más pequeño que permita a clientes reales confirmar o refutar tu supuesto más riesgoso sobre un producto, y luego decide si perseverar o pivotar.
- [Tiempo acotado](tiempo-acotado/): Fija de antemano el tiempo permitido para una actividad, nunca lo extiendas y deja que el alcance de lo que se termina se ajuste.
- [Límite de trabajo en curso](límite-de-trabajo-en-curso/): Pon un tope a cuántos elementos de trabajo puede haber a la vez en cada etapa de un flujo de trabajo, para que el equipo termine el trabajo antes de empezar más y el flujo se vuelva más rápido y predecible.
- [Definición de terminado](definición-de-terminado/): Acuerden una sola lista de verificación explícita y compartida de criterios de calidad que cada pieza de trabajo debe cumplir antes de que alguien pueda decir que está terminada.
- [Historia de usuario](historia-de-usuario/): Describe una rebanada pequeña de funcionalidad desde el punto de vista de la persona que la quiere, como recordatorio de una conversación y de un conjunto de criterios de aceptación comprobables.
- [Retrospectiva](retrospectiva/): Con una cadencia regular, el equipo se detiene a ver cómo ha estado trabajando, acuerda un número pequeño de mejoras concretas y les da seguimiento.
- [Reunión diaria](reunión-diaria/): Una reunión corta a la misma hora cada día en la que el equipo inspecciona el avance hacia su meta, detecta bloqueos y vuelve a planear juntos el siguiente día de trabajo.
- [Ritmo sostenible](ritmo-sostenible/): Planea y trabaja a un ritmo que el equipo pueda mantener de forma indefinida, y trata las horas extra regulares como síntoma de un problema de planeación y no como su solución.
- [Inner source](inner-source/): Aplica las prácticas de colaboración del código abierto dentro de una empresa, para que cualquier ingeniero pueda encontrar, leer y contribuir al código de otro equipo mientras ese equipo sigue siendo responsable de él.
- [Camino dorado](camino-dorado/): Ofrece una ruta con opinión propia, con buen soporte y opcional para las tareas de ingeniería comunes, para que la forma más fácil de construir algo también sea la forma recomendada.
- [Comunidad de práctica](comunidad-de-práctica/): Un grupo voluntario y entre equipos de personas que comparten un oficio se reúne con regularidad para aprender unas de otras y hacer crecer prácticas compartidas de las que ningún equipo es dueño.
- [Dogfooding](dogfooding/): Las personas que construyen un producto lo usan ellas mismas, para trabajo real y antes que los clientes, para que sean las primeras en sentir sus defectos y su fricción.
- [Encuesta de experiencia de desarrollo](encuesta-de-experiencia-de-desarrollo/): Pregunta a los ingenieros, con regularidad y de forma confidencial, cómo sus herramientas, procesos y entorno ayudan o estorban su trabajo, y usa las respuestas junto con los datos de los sistemas para elegir y verificar las mejoras.

## IA y aprendizaje automático

Patrones para preparar datos, entrenar y servir modelos, y construir aplicaciones con modelos de lenguaje.

- [LLM aumentado](llm-aumentado/): Envuelve un modelo de lenguaje con recuperación, herramientas y memoria detrás de una sola interfaz, para que cada flujo de trabajo de nivel superior se construya sobre un modelo que puede buscar información, actuar y recordar.
- [Encadenamiento de prompts](encadenamiento-de-prompts/): Divide una tarea en una secuencia fija de llamadas a un LLM, donde cada llamada trabaja sobre la salida de la anterior y el código verifica el resultado entre pasos.
- [Enrutamiento de LLM](enrutamiento-de-llm/): Clasifica primero cada entrada y luego envíala al prompt, al conjunto de herramientas o al modelo más adecuado para ese tipo de entrada.
- [Seccionamiento y votación](seccionamiento-y-votación/): Corre varias llamadas a un LLM en paralelo, ya sea sobre distintas partes de una tarea (seccionamiento) o sobre la misma tarea varias veces (votación), y combina sus salidas en código.
- [Orquestador-trabajadores](orquestador-trabajadores/): Un LLM central divide una tarea en subtareas en tiempo de ejecución, delega cada una a una llamada a un LLM trabajador y sintetiza los resultados de los trabajadores en una sola respuesta.
- [Evaluador-optimizador](evaluador-optimizador/): Una llamada a un LLM produce un candidato, otra lo evalúa contra criterios explícitos y da retroalimentación, y el ciclo se repite hasta que el candidato aprueba o se agota un presupuesto.
- [Agente autónomo](agente-autónomo/): Deja que un modelo de lenguaje decida su propio siguiente paso en un ciclo, llamando herramientas y leyendo sus resultados, hasta que juzgue cumplida la meta o se agote un presupuesto.
- [ReAct](react/): Haz que un modelo de lenguaje alterne entre escribir un paso de razonamiento corto y realizar una acción, devolviéndole la observación de cada acción antes de que vuelva a razonar.
- [Uso de herramientas](uso-de-herramientas/): Describe funciones a un modelo de lenguaje con nombres y esquemas de entrada para que pueda pedirle a tu código que las ejecute, y luego devuélvele los resultados para que los use en su respuesta.
- [Generación aumentada por recuperación](generación-aumentada-por-recuperación/): Antes de que un modelo de lenguaje responda, busca en tus propios documentos los pasajes relevantes y ponlos en el prompt para que la respuesta se fundamente en fuentes actuales y pueda citarlas.
- [Recuperación agéntica](recuperación-agéntica/): Deja que un modelo de lenguaje conduzca él mismo la recuperación, decidiendo si buscar, qué fuentes y consultas usar, si los resultados bastan y cuándo volver a buscar.
- [Reflexión del agente](reflexión-del-agente/): Haz que un modelo de lenguaje critique su propio intento, usando retroalimentación de pruebas o verificaciones cuando sea posible, y usa esa crítica en un intento revisado.
- [Humano en el circuito](humano-en-el-circuito/): Pausa un sistema de IA en puntos de decisión elegidos para que una persona pueda aprobar, editar o rechazar lo que propone antes de que surta efecto.
- [Barandillas](barandillas/): Envuelve cada llamada al modelo en verificaciones independientes de entrada y salida que bloquean, reescriben o escalan el contenido que rompe tus políticas.
- [LLM como juez](llm-como-juez/): Usa un modelo de lenguaje, guiado por una rúbrica, para calificar o comparar las salidas de un sistema de IA y así evaluar la calidad a una escala que la revisión humana no puede alcanzar.
- [Prompting con pocos ejemplos](prompting-con-pocos-ejemplos/): Muéstrale a un modelo de lenguaje un puñado de ejemplos resueltos de entrada y salida en el prompt para que infiera la tarea, el formato y el criterio que quieres sin ningún entrenamiento.
- [Prompting de cadena de pensamiento](prompting-de-cadena-de-pensamiento/): Pídele a un modelo de lenguaje que recorra pasos intermedios de razonamiento antes de dar su respuesta, para que los problemas de varios pasos reciban el cómputo que necesitan.
- [Salida estructurada](salida-estructurada/): Haz que un modelo de lenguaje devuelva datos que cumplan con un esquema declarado, y luego interprétalos y valídalos, para que el código pueda consumir la salida del modelo con la misma confiabilidad que la respuesta de una API.
- [Caché semántica](caché-semántica/): Reutiliza una respuesta del modelo guardada cuando una solicitud nueva significa lo mismo que una anterior, juzgado por la similitud de los embeddings en lugar del texto exacto.
- [Memoria del agente](memoria-del-agente/): Dale a un agente LLM un almacén fuera de su ventana de contexto donde escriba lo que aprende y del cual recupere lo relevante, para que el conocimiento sobreviva más allá de un solo prompt.
- [Gestión de la ventana de contexto](gestión-de-la-ventana-de-contexto/): Trata la ventana de contexto del modelo como un presupuesto escaso y arma cada prompt de forma deliberada, conservando lo que necesita el siguiente paso y compactando, recortando o posponiendo todo lo demás.
- [Embeddings](embeddings/): Representa entradas de alta cardinalidad o no estructuradas, como palabras, productos o personas usuarias, como vectores densos de pocas dimensiones aprendidos de modo que los elementos parecidos queden cerca entre sí.
- [Almacén de características](almacén-de-características/): Define las características de aprendizaje automático una sola vez, calcúlalas en un solo lugar y sirve los mismos valores al entrenamiento como historial correcto en el tiempo y a producción como consultas de baja latencia.
- [Característica con hash](característica-con-hash/): Mapea un valor categórico a una de un número fijo de cubetas con un hash determinista, para que un modelo pueda aceptar valores que nunca vio en el entrenamiento manteniendo acotado el tamaño de su entrada.
- [Cruce de características](cruce-de-características/): Combina dos o más características categóricas o agrupadas en cubetas en una sola característica sintética para que un modelo simple pueda aprender cómo interactúan.
- [Transformación](transformación/): Conserva las transformaciones de características del modelo como un artefacto explícito y versionado que se ajusta una sola vez con los datos de entrenamiento y se aplica de forma idéntica durante el entrenamiento y el servicio.
- [Puntos de control](puntos-de-control/): Guarda periódicamente el estado de entrenamiento completo de un modelo para que el entrenamiento se pueda reanudar después de una falla, y para que los modelos intermedios se puedan evaluar, comparar y reutilizar.
- [Aprendizaje por transferencia](aprendizaje-por-transferencia/): Parte de un modelo entrenado en una tarea grande y relacionada y adáptalo a tu tarea, para que necesites muchos menos datos etiquetados y mucho menos cómputo que entrenando desde cero.
- [Ensambles](ensambles/): Combina las predicciones de varios modelos entrenados para resolver el mismo problema, de modo que sus errores individuales se cancelen en parte y la predicción combinada sea más precisa y más estable que cualquiera de ellos.
- [Cascada](cascada/): Encadena modelos en secuencia para que cada etapa maneje las entradas de las que está segura y pase solo el resto a una etapa posterior, más especializada o más cara.
- [Rebalanceo](rebalanceo/): Entrena un clasificador útil con datos muy desbalanceados cambiando la mezcla de clases que ve el modelo, el peso que lleva cada clase en la pérdida o la forma en que se plantea el problema.
- [Replanteamiento](replanteamiento/): Cambia la representación de salida de un problema de aprendizaje automático, por ejemplo convirtiendo una regresión en una clasificación sobre cubetas, para que el modelo pueda expresar lo que de verdad necesita decir.
- [Predicciones en dos fases](predicciones-en-dos-fases/): Divide una predicción entre un modelo pequeño y rápido que corre en el dispositivo y decide si pasó algo interesante, y un modelo más grande en la nube que corre solo cuando el primero dice que sí.
- [Función de servicio sin estado](función-de-servicio-sin-estado/): Exporta un modelo entrenado como una función que mapea una solicitud a una predicción sin estado por solicitud, y sírvelo detrás de un endpoint web que pueda escalar horizontalmente sin restricciones.
- [Servicio por lotes](servicio-por-lotes/): Corre un modelo sobre un conjunto de datos grande con un calendario, usando infraestructura distribuida de procesamiento de datos, y guarda las predicciones para que las aplicaciones las consulten en lugar de llamar al modelo.
- [Evaluación continua del modelo](evaluación-continua-del-modelo/): Sigue midiendo un modelo desplegado contra la verdad de referencia fresca y los datos de entrada actuales, para detectar cuándo deja de ser lo bastante bueno y saber cuándo reentrenarlo.
- [Versionado de modelos](versionado-de-modelos/): Trata cada modelo entrenado como una versión inmutable y numerada con su linaje registrado, y sirve las versiones lado a lado para que los clientes y los operadores puedan elegir, comparar y revertir.
- [Pipeline de ML](pipeline-de-ml/): Expresa la preparación de datos, el entrenamiento, la evaluación y el registro como un grafo versionado de pasos en contenedores que se pueden volver a correr de forma independiente, para que un modelo se pueda reconstruir de forma automática y reproducible.

## Antipatrones

Respuestas comunes a problemas recurrentes que parecen razonables pero hacen más daño que bien.

- [Gran bola de lodo](gran-bola-de-lodo/) (antipatrón): Un sistema sin arquitectura reconocible, donde cada parte se mete en todas las demás y la estructura existe solo por accidente.
- [Objeto dios](objeto-dios/) (antipatrón): Una sola clase sabe demasiado y hace demasiado, así que cada cambio en el sistema tiene que pasar por ella.
- [Código espagueti](código-espagueti/) (antipatrón): Código cuyo flujo de control está tan enredado con banderas, saltos y estado compartido que no puedes seguir un camino a través de él sin rastrear cada línea.
- [Flujo de lava](flujo-de-lava/) (antipatrón): El código experimental o a medio terminar se endurece en producción, y como nadie recuerda por qué está ahí, nadie se atreve a quitarlo.
- [Martillo de oro](martillo-de-oro/) (antipatrón): Una herramienta o técnica familiar se aplica a cada problema, encaje o no, porque el equipo la conoce bien y ya tuvo éxito con ella.
- [Ancla de barco](ancla-de-barco/) (antipatrón): Un componente, una biblioteca o una pieza de hardware que no sirve para nada útil se conserva en el sistema, por lo general por lo que costó adquirirlo o construirlo.
- [Poltergeist](poltergeist/) (antipatrón): Una clase de vida corta, sin estado ni responsabilidad reales, aparece solo para poner en marcha el comportamiento de otros objetos y luego desaparece, agregando indirección sin agregar significado.
