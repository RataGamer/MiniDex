# MiniDex

**MiniDex** es una Pokédex ligera pensada para el **juego competitivo** que ahora también incluye una **arena de combates Pokémon 6 contra 6** al estilo de Pokémon Showdown, completamente en español, con salas online P2P y creador de equipos. Todo funciona como web estática desplegada en GitHub Pages.

🌐 **Web:** [MiniDex](https://ratagamer.github.io/MiniDex/)

![Pantalla de inicio de MiniDex](docs/images/inicio.png)

## Pokédex: ¿qué puedes consultar?

- **Pokémon:** tipos, estadísticas, debilidades y resistencias, formas y cadena evolutiva.
- **Movimientos:** tipo, categoría, potencia, precisión, PP y descripción de sus efectos.
- **Habilidades:** descripción y Pokémon que pueden tener cada habilidad.
- **Objetos:** información y efecto de los objetos.
- **Aprendizaje de movimientos:** consulta qué movimientos aprende cada Pokémon y filtra por método o generación.

La sección de Pokédex mantiene su enfoque de **consulta rápida y resumida**: carga al instante sin descargar el simulador de combate (este se carga de forma diferida solo al entrar en **Sala online**, **Jugar contra bot** o **Mis equipos**). No pretende ser una enciclopedia exhaustiva ni sustituir a una calculadora de daño especializada.

## Combates 6v6

Desde los accesos directos bajo el buscador puedes entrar directamente a cada modo:

- **Sala online (P2P con WebRTC):** crea salas privadas con código o enlace directo para jugar contra amigos en **BO1** o **BO3**, con equipos aleatorios o propios. El anfitrión ejecuta el simulador y aplica niebla de guerra (solo envía a cada jugador su información). Incluye **reconexión automática** si recargas o pierdes la conexión brevemente.
  > *Nota:* las salas online usan conexión directa P2P (PeerJS / WebRTC), por lo que requieren tener WebRTC habilitado en el navegador.
- **Jugar contra Bot:** partidas locales individuales 6v6 contra el bot de MiniDex eligiendo entre equipos **aleatorios** o **uno de tus equipos guardados**.
- **Motor real de reglas:** impulsado por [`@pkmn/sim`](https://github.com/pkmn/ps) y `@pkmn/randoms` (Gen 9), sin mecánicas programadas a mano.
- **Estadio 3D y fondos 2D:**
  - Estadio 3D propio con **Three.js** (5 escenarios seleccionables o aleatorio) y modo 2D con fondos ilustrados.
  - Sprites animados de frente y espalda, animaciones de entrada, ataque, daño, teracristalización y debilitado, barras de PS suaves y ritmo de turnos pausado.
  - **Peligros visuales en el campo** (Trampa Rocas, Púas, Púas Tóxicas, Red Viscosa y pantallas como Reflejo, Pantalla de Luz o Velo Aurora) que se muestran directamente sobre el terreno y desaparecen al ser despejados.
  - **Iconos pixel-art** del equipo en la barra superior (con Poké Balls para los huecos sin revelar del rival).
  - **Fichas desplegables y niebla de guerra:** pasa el ratón (o mantén pulsado en móvil) sobre un Pokémon, movimiento, habilidad u objeto para ver sus datos completos. En tus Pokémon del banquillo se muestra la **eficacia (`×4`, `×2`, `×½`, `×¼`, `×0`)** de cada movimiento frente al rival activo.
  - **Registro de turnos** en español para repasar todo lo ocurrido, con tarjetas de resumen en la parte inferior de la arena.
- **Música y efectos de sonido:** selector de temas de combate contra entrenador (Gen I–IX y Pokémon Champions), gritos de los Pokémon al entrar y controles de volumen y silencio independientes (al 10 % por defecto).

## Creador de equipos (`Mis equipos`)

- Búsqueda de Pokémon, objetos y movimientos en **español e inglés** (filtrada por formato legal).
- Formatos soportados: **Gen 9 OU**, **Ubers**, **Anything Goes** y **National Dex**.
- Editor completo con habilidades, objetos, movimientos legales, 25 naturalezas en español, sliders de EVs (máx. 508), IVs, teratipo, shiny y cálculo de estadísticas en vivo.
- **Validación automática** con `@pkmn/sim`, guardado local en el navegador e **importar / exportar en formato de texto de Pokémon Showdown**.

## Capturas de la interfaz

### Ficha de Pokémon

La ficha reúne información útil para revisar rápidamente sus características y preparar una estrategia.

![Ejemplo ilustrativo de una ficha Pokémon en MiniDex](docs/images/ficha-pokemon.png)

### Combate 6v6 en Estadio 3D

Estadio 3D en Three.js con peligros visuales (Trampa Rocas y Púas), iconos pixel-art de equipo, registro de turnos en español, eficacia en los botones de movimiento y barra de equipo siempre fija.

![Combate 6v6 en estadio 3D en MiniDex](docs/images/combate-3d.png)

### Sala online (BO1 / BO3)

Creación de salas privadas P2P y unión mediante código para jugar contra amigos con equipos aleatorios o propios.

![Pantalla de Sala online en MiniDex](docs/images/sala-online.png)

### Creador de equipos (`Mis equipos`)

Editor con validación en vivo, EVs/IVs, naturalezas en español, teratipo e importación/exportación compatible con Pokémon Showdown.

![Creador de equipos en MiniDex](docs/images/mis-equipos.png)

> Las imágenes son capturas exactas de la interfaz de MiniDex en el momento en que se tomaron. La web puede haber cambiado desde entonces.

## Desarrollo local

El proyecto se empaqueta con **Vite** y usa **pnpm**:

```bash
pnpm install
pnpm run dev       # Servidor de desarrollo
pnpm run build     # Build estático en dist/
pnpm run preview   # Vista previa del build de producción
```

- **Audio opcional local:** si quieres usar pistas propias adicionales en local o en tu despliegue, puedes colocarlas en `public/audio/` (por ejemplo `champions-trainer.mp3`, `sv-trainer.mp3` o `swsh-trainer.mp3`).
- **Despliegue:** GitHub Pages automático mediante [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

## Datos y créditos

- Datos, nombres, sprites y gritos: [PokéAPI](https://pokeapi.co/) y sus repositorios públicos ([datos](https://github.com/PokeAPI/pokeapi) y [sprites](https://github.com/PokeAPI/sprites)).
- Motor de combate y validación de equipos: [`@pkmn/sim` y `@pkmn/randoms`](https://github.com/pkmn/ps) (MIT).
- Escenarios 3D: [Three.js](https://threejs.org/) (MIT).
- Salas online P2P: [PeerJS](https://peerjs.com/) (MIT).
- Empaquetado web: [Vite](https://vite.dev/) (MIT).
- Música de combate de referencia: fuentes de [Pokémon Showdown](https://pokemonshowdown.com/) (sin copiar código del cliente AGPL) y pistas locales opcionales en `public/audio/`.
- Tipografía del logo: Inter, distribuida bajo la [SIL Open Font License](https://github.com/rsms/inter/blob/master/LICENSE.txt) y servida por Google Fonts.

## Aviso legal

MiniDex es un proyecto de fans, sin ánimo de lucro, no afiliado, patrocinado ni respaldado por Nintendo, Creatures Inc., GAME FREAK inc. ni The Pokémon Company. Pokémon y los nombres, imágenes, sonidos y elementos relacionados son marcas registradas y/o obras protegidas por derechos de sus respectivos propietarios. Todos los derechos pertenecen a sus titulares.

El proyecto tiene fines informativos y recreativos, no contiene publicidad, no cobra por su uso y no recoge datos personales. Tus equipos y ajustes se guardan únicamente en tu navegador (`localStorage`), y las partidas online utilizan conexión directa entre jugadores mediante WebRTC. Si un titular de derechos solicita la retirada de algún contenido, se atenderá la solicitud.
