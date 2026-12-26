# MiniDex

**MiniDex** es una Pokédex ligera orientada al **juego competitivo** con una **arena de combates Pokémon 2D** al estilo de Pokémon Showdown, completamente en español. Incluye formatos oficiales **Pokémon Champions (Reg M-D)** con Megaevoluciones, **Caos Total**, **Gen 9 Clásico**, una **IA táctica con niebla de guerra**, **salas online P2P (BO1 / BO3)** y un **creador de equipos** compatible con Showdown. Todo funciona como web estática desplegada en GitHub Pages.

🌐 **Web:** [MiniDex](https://ratagamer.github.io/MiniDex/)

![Pantalla de inicio de MiniDex](docs/images/inicio.png)

## Pokédex: ¿qué puedes consultar?

- **Pokémon:** tipos, estadísticas (Base, Nv. 50 y Nv. 100), debilidades y resistencias, formas y cadena evolutiva.
- **Movimientos:** tipo, categoría, potencia, precisión, PP y descripción de sus efectos.
- **Habilidades:** descripción y Pokémon que pueden tener cada habilidad.
- **Objetos:** información y efecto de los objetos.
- **Aprendizaje de movimientos:** consulta qué movimientos aprende cada Pokémon y filtra por método o generación.

La Pokédex carga al instante sin descargar el simulador de combate (este se importa de forma diferida únicamente al entrar en **Sala online**, **Jugar contra bot** o **Mis equipos**).

## Arena de combates

Desde los accesos directos bajo el buscador puedes entrar directamente a **Sala online**, **Jugar contra bot** o **Mis equipos**.

### Modos y regulaciones (7 formatos)

- **Pokémon Champions · Reg M-D** (Nv. 50, Megaevoluciones):
  - **Champions VGC (Dobles 4v4):** formato de torneos con vista previa 6v6 (eliges 4).
  - **Champions Singles (3v3):** individual con vista previa 6v6 (eliges 3).
  - **Champions 6v6:** combate completo 6 contra 6 con reglas Reg M-D.
  - Los equipos aleatorios de Champions se generan a partir de un *pool* competitivo de **116 sets** (51 Megas y 65 *staples*) y **12 arquetipos reales de torneo**, con variantes de objetos y movimientos.
- **Free-For-All Caos (Sin reglas):**
  - **Caos Total Dobles (6v6)** y **Caos Total Individual (6v6):** cualquier evolución final, forma alternativa, legendario, singular o Mega con habilidades, objetos y movimientos aleatorios.
- **Gen 9 Clásico (Showdown):**
  - **Aleatorio Dobles (6v6)** y **Aleatorio Individual (6v6)** generados con `@pkmn/randoms`.

### IA del rival (niebla de guerra justa)

Al jugar contra el bot puedes elegir entre 3 niveles de dificultad desde un selector minimalista con descripción al pasar el ratón:

- **Aleatorio:** elige jugadas al azar.
- **Normal:** evalúa el daño y prioriza movimientos eficaces.
- **Táctica:** juega con su propio estado visible (sin leer tu equipo oculto), calcula daño, realiza cambios estratégicos con control anti-bucle, gestiona Dobles/VGC y vista previa, y decide cuándo Megaevolucionar o Teracristalizar.

### Salas online P2P (WebRTC)

- Salas privadas con código o enlace directo mediante **PeerJS / WebRTC**, en formato **BO1** o **BO3**, con equipos aleatorios o propios.
- El anfitrión ejecuta el simulador aplicando **niebla de guerra estricta** (solo envía a cada jugador su información visible).
- Incluye **reconexión automática** si recargas o pierdes la conexión brevemente y opción de **cancelar jugada** mientras el rival aún no ha elegido.

> *Nota:* al funcionar sin servidor propio mediante conexión directa P2P, las salas online requieren tener **WebRTC habilitado** en el navegador.

### Interfaz 2D y experiencia de combate

- **16 escenarios 2D de Pokémon Showdown** (o modo aleatorio en cada combate) con selector visual en ajustes.
- **Sprites animados** de frente y espalda con escalado proporcional y *fallback* universal para formas especiales y Megaevoluciones.
- **Vista previa 6v6 enfrentada** en formatos VGC y 3v3 antes de empezar el combate, con selección directa de tu orden de salida.
- **Peligros y efectos visuales en campo:** Trampa Rocas, Púas, Púas Tóxicas, Red Viscosa y pantallas (Reflejo, Pantalla de Luz, Velo Aurora) con los recursos de Pokémon Showdown, además de indicador visual para **Comandar** (*Dondozo + Tatsugiri*).
- **Información clara sin desorden:** fichas desplegables en vivo (incluidas tus unidades en vista previa), **eficacia (`×4`, `×2`, `×½`, `×¼`, `×0`)** en cada movimiento y banquillo, botones de movimiento en una fila, iconos pixel-art de ambos equipos y registro de turnos en español.
- **UX táctil adaptada a móvil:** prevención de selección accidental de texto/imágenes, inspección rápida en **1 toque** y confirmación de movimientos/cambios en **2 toques**.

### Música y audio

- Pistas de combate contra entrenador de **Gen I–IX** y **Pokémon Champions** (con modo aleatorio y pista actual en ajustes).
- Motor **Web Audio API** con bucles exactos (`loopStart` / `loopEnd`) en pistas locales y personalizadas, caché persistente (`Cache API`) y **precarga silenciosa** antes de iniciar el combate.
- La música arranca al comenzar el primer turno (silencio durante la vista previa en Champions), se detiene al terminar la partida e incluye gritos de Pokémon y controles independientes de volumen y silencio (10 % por defecto).

## Creador de equipos (`Mis equipos`)

- **8 formatos soportados:**
  - *Champions:* `Champions VGC · Reg M-D (Dobles 4v4)`, `Champions · Reg M-D (3v3)` y `Champions · Reg M-D (6v6)`.
  - *Gen 9:* `Gen 9 Doubles OU`, `Gen 9 OU`, `Gen 9 Ubers`, `Gen 9 Sin límites (AG)` y `Dex Nacional (Gen 9)`.
- Búsqueda de Pokémon, objetos y movimientos en **español e inglés** filtrada por legalidad del formato.
- **Reordenar arrastrando y soltando** los huecos del equipo.
- Editor completo con habilidades, objetos, movimientos legales, 25 naturalezas en español, **atajos rápidos de EVs/IVs** (`Atq + Vel`, `AtE + Vel`, `PS + Atq`, `PS + AtE`, `PS + Def`, `PS + DfE`, `0 EVs`, `0 IV Atq`, `0 IV Vel`, `31 IVs`), teratipo o mecánica de Megaevolución, shiny y cálculo de estadísticas en vivo.
- **Validación automática** con `@pkmn/sim`, guardado local en el navegador (`localStorage`), botón directo para probar contra el bot e **importar / exportar en formato de texto de Pokémon Showdown**.

## Capturas de la interfaz

### Ficha de Pokémon

Consulta rápida de estadísticas (Base, Nv. 50 y Nv. 100), tabla de daño recibido y cadena evolutiva.

![Ficha de Pokémon en MiniDex](docs/images/ficha-pokemon.png)

### Combate Champions VGC (Dobles 4v4)

Escenario 2D de Pokémon Showdown con sprites proporcionales, Megaevolución, HUD integrado, eficacia visible en cada movimiento y registro de turnos en español.

![Combate Champions VGC Dobles 4v4 en MiniDex](docs/images/combate-vgc.png)

### Vista previa 6v6 enfrentada

Selección de equipo en orden de salida frente a la alineación rival antes de iniciar los combates VGC y 3v3.

![Vista previa 6v6 en Champions VGC en MiniDex](docs/images/vista-previa.png)

### Jugar contra bot e IA del rival

Selector de equipos (`Aleatorios` / `Mi equipo`), dificultad de IA (`Aleatorio` / `Normal` / `Táctica`) y las tres categorías de regulación.

![Configuración de combate contra bot en MiniDex](docs/images/combate-bot.png)

### Sala online (BO1 / BO3)

Creación y unión a salas privadas P2P con código para jugar con equipos aleatorios o propios en cualquiera de los 7 formatos.

![Pantalla de Sala online en MiniDex](docs/images/sala-online.png)

### Creador de equipos (`Mis equipos`)

Editor con validación legal en vivo, atajos rápidos de EVs/IVs, naturalezas en español, slots reordenables e importación/exportación de Showdown.

![Creador de equipos en MiniDex](docs/images/mis-equipos.png)

> Las capturas muestran la interfaz actual de MiniDex y pueden variar en futuras actualizaciones.

## Desarrollo local

El proyecto se empaqueta con **Vite** y usa **pnpm**:

```bash
pnpm install
pnpm run dev       # Servidor de desarrollo
pnpm run build     # Build estático en dist/
pnpm run preview   # Vista previa del build de producción
```

- **Audio local:** las pistas locales con bucle exacto se encuentran en `public/audio/` (`champions-trainer.mp3`, `sv-trainer.mp3` y `swsh-trainer.mp3`).
- **Despliegue:** GitHub Pages automático mediante [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

## Datos y créditos

- Datos, nombres, sprites y gritos: [PokéAPI](https://pokeapi.co/) y sus repositorios públicos ([datos](https://github.com/PokeAPI/pokeapi) y [sprites](https://github.com/PokeAPI/sprites)).
- Motor de combate y validación de equipos: [`@pkmn/sim` y `@pkmn/randoms`](https://github.com/pkmn/ps) (MIT).
- Salas online P2P: [PeerJS](https://peerjs.com/) (MIT).
- Empaquetado web: [Vite](https://vite.dev/) (MIT).
- Fondos 2D, recursos de peligros en campo y música clásica de combate: [Pokémon Showdown](https://play.pokemonshowdown.com/) (sin copiar código del cliente AGPL).
- Tipografía del logo: Inter, distribuida bajo la [SIL Open Font License](https://github.com/rsms/inter/blob/master/LICENSE.txt) y servida por Google Fonts.

## Aviso legal

MiniDex es un proyecto de fans, sin ánimo de lucro, no afiliado, patrocinado ni respaldado por Nintendo, Creatures Inc., GAME FREAK inc. ni The Pokémon Company. Pokémon y los nombres, imágenes, sonidos y elementos relacionados son marcas registradas y/o obras protegidas por derechos de sus respectivos propietarios. Todos los derechos pertenecen a sus titulares.

El proyecto tiene fines informativos y recreativos, no contiene publicidad, no cobra por su uso y no recoge datos personales. Tus equipos y ajustes se guardan únicamente en tu navegador (`localStorage` y `Cache API` / `IndexedDB` para el audio), y las partidas online utilizan conexión directa entre jugadores mediante WebRTC. Si un titular de derechos solicita la retirada de algún contenido, se atenderá la solicitud.
