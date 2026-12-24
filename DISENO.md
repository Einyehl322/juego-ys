# AFTERDUSK — Documento de diseño

Juego de supervivencia zombie realista para 2 jugadores online, hecho para iPhone (web instalable, PWA). Este documento es la fuente de verdad del proyecto: si el código y el documento se contradicen, pregunta antes de seguir.

Todo el arte, los nombres, los textos y el mapa son originales. El género es el de los simuladores de supervivencia, pero no se copian gráficos, nombres, mapas ni textos de otros juegos.

---

## 1. De qué trata

Puerto Ceniza es una ciudad costera ficticia, siempre con neblina. Hace nueve días llegó un barco con la tripulación enferma. Hoy nadie contesta el teléfono, las calles están cortadas y el último ferry se fue sin volver.

Rosa y Bruno estaban en extremos opuestos de la ciudad cuando todo cayó. Lo único que tienen es una radio de mano cada uno, casi sin batería.

**La partida empieza separados.** El primer objetivo es encontrarse vivos. Después, el juego es abierto: buscar comida, montar un refugio, aguantar los cortes de agua y luz, pasar el invierno.

No hay final feliz garantizado. La pregunta del juego es: **¿cuántos días aguantan juntos?**

Objetivo largo opcional: una señal de radio repite unas coordenadas en el mar. Reparar una lancha (piezas, combustible y habilidad de mecánica) permite escapar y cerrar la partida.

Opción al crear partida: empezar separados o empezar juntos.

## 2. Personajes

Los dos son adultos. Nadie en el mundo comenta que Rosa es una gata: es simplemente una sobreviviente más. Referencia visual: `personajes.png`.

### Rosa — 27 años, repartidora en bicicleta
- **Aspecto:** gata antropomórfica de pelaje rosa empolvado con rayas atigradas más oscuras, ojos verde amarillento con pupila vertical, una muesca en la oreja y una cicatriz en la mejilla. Proporciones de adulta. Casaca militar verde oliva, pañoleta mostaza, pantalón gris, botas, mochila de reparto.
- **Arma inicial:** barreta.
- **Ventajas:** pasos silenciosos (ruido −30 %), mejor visión nocturna, trepa vallas más rápido.
- **Desventajas:** carga menos peso (−20 %), golpea con menos fuerza.
- **Habilidades iniciales:** Sigilo 2, Agilidad 2, Recolección 1.

### Bruno — 31 años, mecánico de barrio
- **Aspecto:** humano, pelo corto oscuro, barba, camisa de franela marrón arremangada, jeans, botas de trabajo, cinturón de herramientas.
- **Arma inicial:** llave inglesa grande.
- **Ventajas:** carga más peso (+20 %), empuja más fuerte, repara y arranca vehículos.
- **Desventajas:** hace más ruido al caminar (+15 %), gasta más comida.
- **Habilidades iniciales:** Mecánica 2, Carpintería 1, Arma contundente 1.

### Nubi — personaje extra
- **Aspecto:** gata joven en 3D, de proporciones naturales y ropa de superviviente. Tiene 8 skins con los colores del diseño original, apagados para encajar en la ciudad.
- **Juego:** mismas ventajas, desventajas y barreta que Rosa: elegirla es cuestión de gusto.
- **Animación:** esqueleto con codos, rodillas, tobillos y cola por tramos. El pie de apoyo toca el suelo y las posturas se mezclan sin saltos.
- **Ánimo:** miedo, sin aliento, triste, sed, hambre y sueño se ven en la postura, en un globito y en una etiqueta. No cambian las reglas.
- **Gestos:** todos los personajes pueden saltar y saludar. El salto no cruza obstáculos y hace ruido al caer.

Ambos se pueden elegir en cualquier modo. Más adelante: creador de personaje con rasgos positivos y negativos por puntos.

## 3. Cámara y aspecto

- Vista desde arriba en tercera persona, inclinada unos 50–55°, proyección ortográfica o con perspectiva muy suave. El personaje se ve siempre completo.
- La cámara sigue con suavizado y se adelanta un poco hacia donde miras. Pellizcar para acercar o alejar.
- Al entrar a un edificio desaparecen el techo y las paredes que tapan al personaje.
- **Cono de visión:** ves bien hacia delante. Lo que queda detrás o tras una pared se oscurece, y los zombies que no ves no se dibujan (solo se insinúan si los oyes).
- Paleta apagada: grises, verdes oscuros, marrones. El rosa de Rosa es el color fuerte.
- Luz real: día, noche, linterna, fogatas, neblina, lluvia.
- Animaciones con mezcla entre caminar, trotar, correr y agacharse; el cuerpo gira de forma continua, sin saltos.

## 4. Tecnología

- **TypeScript + Vite + Three.js.** Personajes y mundo en 3D low-poly con cámara fija inclinada. Motivos: giros y animaciones fluidas, luces y sombras reales, y no hace falta dibujar cada personaje en 8 direcciones.
- Si el proyecto ya empezó con otro motor, propón la migración antes de avanzar: ahora cuesta poco, después mucho.
- **PWA** instalable en iPhone, horizontal, con zona segura (notch), aviso de "gira el teléfono" y audio activado tras el primer toque.
- Modelos provisionales con formas simples. Después, paquetes con licencia CC0 (por ejemplo Quaternius o Kenney); verifica la licencia de cada paquete y anótala en `CREDITOS.md`. Rosa necesita modelo propio.
- **Guardado:** IndexedDB, autoguardado cada minuto y al salir, con número de versión y migraciones. Botón para exportar e importar la partida como archivo.

### Reglas de arquitectura (no negociables)
1. La **simulación** (`src/sim/`) no importa Three.js ni toca el DOM. Paso fijo de 20 ticks por segundo.
2. El **render** solo lee el estado e interpola entre ticks.
3. Todo el estado es serializable. Aleatoriedad con semilla.
4. Los jugadores envían **comandos**; solo la simulación cambia el estado.
5. La red va detrás de `NetworkTransport`, con `LocalTransport` y `PeerTransport`.
6. Los valores de balance viven en `src/data/` como datos, no repartidos por el código.
7. La simulación tiene pruebas automáticas (Vitest).

### Rendimiento en iPhone
- Objetivo: 60 fps; mínimo aceptable: 30 fps estables.
- Mundo dividido en sectores de 32×32 m; solo se cargan los cercanos.
- Hasta 60 zombies dibujados y 150 simulados en detalle. Los lejanos se simulan como grupos.
- Instancing para zombies y objetos repetidos, una sola luz con sombra, resolución de render limitada.
- Contador de fps y de zombies activable en un menú de depuración.

## 5. Sistemas del juego

Los números son puntos de partida para ajustar jugando.

### 5.1 Tiempo y mundo
- 1 día de juego = 40 minutos reales (configurable).
- Estaciones, temperatura, lluvia, neblina, tormentas y noches realmente oscuras.
- La luz se corta entre los días 7 y 21; el agua, entre los días 10 y 25. Los refrigeradores dejan de funcionar y la comida se pudre.
- El mundo se degrada: vegetación que crece, basura, edificios quemados.

### 5.2 Necesidades
| Necesidad | Si la descuidas |
|---|---|
| Hambre | Menos fuerza, curación más lenta, pérdida de vida |
| Sed | Menos energía, luego pérdida de vida (más rápido que el hambre) |
| Cansancio | Visión reducida, golpes débiles, tropiezos |
| Energía | Al agotarse no puedes correr ni golpear bien |
| Temperatura | Frío: resfriado e hipotermia. Calor: más sed |
| Pánico | Menor puntería y visión más estrecha |
| Ánimo | Aburrimiento y tristeza hacen más lentas las acciones |

Se muestran como íconos solo cuando importan, con 4 niveles de gravedad, para no llenar la pantalla.

### 5.3 Salud por partes del cuerpo
- Cabeza, torso, brazos, manos, piernas y pies, cada uno con su estado.
- Heridas: rasguño, corte, mordida, quemadura, fractura, vidrio clavado. Sangran, duelen y se infectan si están sucias.
- Tratamiento: vendar, desinfectar, sacar vidrio, coser, entablillar. **Tu compañero puede curarte más rápido y mejor.**
- Una pierna herida te hace cojear; un brazo herido te hace golpear más lento.
- Infección zombie: rasguño 7 %, corte 25 %, mordida 100 %. Es mortal en 2 o 3 días. Al crear la partida se elige: mortal, curable con un antídoto muy raro, o desactivada.

### 5.4 Zombies
- Sentidos separados: vista (cono y luz), oído (radio según el ruido) y memoria corta.
- Estados: quieto, deambular, investigar, perseguir, golpear puerta, atacar, comer, caído.
- Lentos, pero no se cansan. Uno es manejable, tres son peligrosos, diez son una huida.
- Se agrupan, migran entre zonas y siguen a otros que ya persiguen algo.
- Rompen puertas, ventanas y barricadas. Pueden caerse y arrastrarse.
- Opciones: cantidad, velocidad, sentidos y si reaparecen.

### 5.5 Combate
- Cuerpo a cuerpo con empujón, golpe cargado y remate en el suelo. Importan la dirección, la distancia, la energía y el estado del arma.
- Las armas se gastan y se rompen. Se pueden reparar unas pocas veces.
- Armas de fuego escasas, con retroceso, recarga y atascos. El disparo atrae a todo el barrio.
- Ropa con protección por zona y que se rompe.

### 5.6 Sigilo y ruido
- Todo tiene un radio de ruido aproximado: agachado 2 m, caminar 5 m, correr 12 m, romper ventana 20 m, alarma 60 m, disparo 80 m.
- Las paredes y puertas cerradas lo reducen; la lluvia lo tapa.
- Cortinas, luces apagadas y puertas cerradas evitan que te vean.
- Se puede distraer con alarmas, radios u objetos lanzados.

### 5.7 Inventario y saqueo
- Peso y volumen. Mochilas y bolsas dentro del inventario. Ir sobrecargado te cansa y hace daño.
- Contenedores con contenido coherente: farmacia con medicinas, taller con herramientas, cocina con comida.
- Transferir lleva tiempo y te deja expuesto.

### 5.8 Comida
- Comida fresca, que se pudre, y enlatada, que necesita abrelatas.
- Cocinar en hornilla, fogata o parrilla. Comida cruda o podrida enferma.
- Agua de lluvia que hay que hervir. Pesca, trampas, recolección y huerto con cultivos por estación.

### 5.9 Construcción y fabricación
- Barricar puertas y ventanas con tablas o metal.
- Construir paredes, pisos, escaleras, puertas, cajas y recolectores de lluvia.
- Desarmar muebles y aparatos para obtener materiales.
- Recetas que se aprenden con habilidad, revistas y libros.
- Generador: luz y refrigeración a cambio de combustible y mucho ruido.

### 5.10 Habilidades
Niveles 0 a 10, suben con el uso y más rápido si leíste el libro: fuerza, resistencia, agilidad, sigilo, armas contundentes, cortantes y de fuego, carpintería, metalurgia, mecánica, electricidad, primeros auxilios, cocina, agricultura, pesca, recolección y costura.

### 5.11 Vehículos
- Llaves, puente, combustible, batería, llantas y motor con estado propio.
- Dos asientos o más: uno conduce y el otro busca en el mapa o dispara.
- Hacen ruido, dañan al chocar y sirven como almacén.

### 5.12 Eventos
- Helicóptero que atrae hordas, disparos lejanos, alarmas de casas, tormentas, incendios.
- Radio con mensajes de otros sobrevivientes que cuentan la historia.

### 5.13 Muerte
- Permanente. Resumen con días sobrevividos, zombies y causa.
- Quien muere infectado **se levanta como zombie**, con su ropa y su mochila.
- El compañero sigue vivo. El que murió puede entrar con un sobreviviente nuevo en el mismo mundo.

## 6. Cooperativo online

- Uno crea la partida y recibe un código corto; el otro lo escribe y entra. Máximo 2 jugadores.
- El teléfono del anfitrión simula el mundo. El invitado envía comandos y recibe el estado, con predicción local de su movimiento.
- Conexión WebRTC con PeerJS. En algunas redes (sobre todo datos móviles) la conexión directa falla y hace falta un servidor TURN: deja su configuración preparada y muestra un error claro.
- Si el anfitrión bloquea el teléfono o sale de la app, la partida se pausa para ambos. Reconexión automática.
- La partida se guarda en el teléfono del anfitrión, con copia en el del invitado.
- Dormir acelera el tiempo solo si ambos duermen.
- Acciones de pareja: curar, intercambiar objetos, abrirle la puerta al otro, levantarlo si cae, señalar un punto, gestos.
- Radio de mano: mensajes cortos a distancia mientras tenga batería.

## 7. Controles táctiles

- **Izquierda:** joystick. Suave camina, a fondo trota.
- **Derecha:** atacar (mantener para cargar), empujar, correr, agacharse, interactuar.
- El botón de interactuar cambia según lo que tengas cerca. Mantenerlo abre más opciones.
- Dos ranuras rápidas para arma y linterna o venda.
- Inventario a pantalla completa por secciones, usable con el pulgar. El tiempo no se detiene.
- Interfaz pensada primero para iPhone horizontal: respeta el notch, usa pocos textos e íconos finos, y la misma paleta de atardecer en todas las pantallas.
- Botones de al menos 44 px. En PC: teclado y ratón para pruebas.

## 8. Mapa

- **Primera versión:** una manzana con dos casas, una tienda, una farmacia y una calle con autos.
- **Mapa final:** puerto y muelles, centro, barrio residencial, mercado, hospital, comisaría, zona industrial, cerros y campo.
- Creado con piezas modulares. La posición del saqueo cambia en cada partida.

## 9. Fases

No se pasa de fase hasta que la anterior funciona en un iPhone real.

| Fase | Contenido | Se da por terminada cuando |
|---|---|---|
| 0 | Proyecto, PWA y publicación | El ícono abre a pantalla completa en el iPhone |
| 1 | Movimiento, cámara, mapa, paredes, techos | Rosa entra y sale de una casa con fluidez |
| 2 | Zombies, ruido, visión, combate, vida, **sonido básico** | Se puede morir y dan ganas de reintentar |
| 3 | Inventario, saqueo, hambre, sed, cansancio, guardado, **tutorial del primer día** | Se sobreviven 3 días y se retoma la partida |
| 4 | **Online para 2 y elección de Rosa o Bruno**, **tareas para dos** | Juegan 30 minutos desde dos casas sin cortes |
| 5 | Heridas por partes, infección, curar al otro | Una mordida cambia los planes |
| 6 | Barricadas, construcción, fabricación, habilidades | Hay un refugio que aguanta una horda |
| 7 | Clima, estaciones, cortes, cocina, huerto, pesca | El invierno es un problema real |
| 8 | Vehículos, armas de fuego, generador | Se puede cruzar el mapa en auto |
| 9 | Mapa completo, eventos, radio, historia, lancha | Se puede escapar |
| 10 | Arte final, sonido, balance, rendimiento | 60 fps en una partida larga |

El online entra en la fase 4 a propósito: agregarlo al final obligaría a rehacer medio juego.

### Detalle de la fase 2: sonido básico
- Zombies con dirección: se oye de qué lado vienen.
- Pasos distintos según el piso.
- Golpes.
- Música que sube con el peligro.

### Detalle de la fase 3: tutorial del primer día
- Corto, dentro de la propia partida.
- Los consejos aparecen según la situación.
- Se pueden desactivar.

### Detalle de la fase 4: tareas para dos
Toda tarea para dos tiene una alternativa más lenta o más ruidosa para quien juegue solo. Nada queda bloqueado por no tener compañero.
- Mover muebles pesados.
- Ayudar al otro a subir muros.
- Vigilar mientras el otro fuerza una puerta.

## 10. Forma de trabajo

- Explicar todo en español simple; quien dirige el proyecto es principiante y usa Windows, sin Mac.
- Antes de cada fase: plan corto y esperar aprobación.
- Pasos pequeños, con un commit por cada paso que funcione.
- Al terminar cada paso: qué probar, dónde tocar y qué debería verse.
- No adelantar sistemas de fases futuras, pero no tomar decisiones que los impidan.
- Ante una duda de diseño, preguntar.

## 11. Ideas para después

Sin fase asignada. No se programan hasta decidirlo, pero conviene no tomar decisiones que las impidan.

- Misiones por radio.
- Chat de voz por cercanía.
- Decoración del refugio.
- Mascota.
- Diario de la partida.
- Otros sobrevivientes.
- Animales.
- Sótanos y edificios altos.
- Modos de juego.
- Ahorro de batería.
- Copia en la nube.
