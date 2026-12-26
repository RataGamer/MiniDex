# MiniDex

Pokédex competitiva ligera y arena de combates Pokémon 2D en español, desplegada en GitHub Pages.

🌐 **Web:** [ratagamer.github.io/MiniDex](https://ratagamer.github.io/MiniDex/)

![Pantalla de inicio de MiniDex](docs/images/inicio.png)

## Qué incluye

- **Pokédex rápida:** búsqueda ES/EN de Pokémon, movimientos, habilidades y objetos con estadísticas (Base, Nv. 50 y Nv. 100), tabla de daño recibido con habilidades, cadena evolutiva, flags competitivos y aprendizaje por generación.
- **Combates 2D (7 formatos):** **Pokémon Champions Reg M-D** (VGC Dobles 4v4, Singles 3v3 y 6v6 con Megaevoluciones), **Caos Total** (Dobles e Individual) y **Gen 9 Clásico**.
- **IA con niebla de guerra:** 3 niveles (`Aleatorio`, `Normal` y `Táctica`) sin hacer trampas con tu equipo oculto.
- **Salas online P2P:** códigos y enlaces directos en **BO1** o **BO3** con reconexión automática (*requiere WebRTC*).
- **Creador de equipos (`Mis equipos`):** 8 formatos (Champions y Gen 9), drag & drop, atajos de EVs/IVs, validación con `@pkmn/sim` e importar/exportar en formato Showdown.
- **Audio y móvil:** 16 escenarios 2D y música Gen I–IX + Champions con bucles exactos, gritos y controles táctiles adaptados (2 toques para confirmar).

## Capturas

### Ficha de Pokémon
![Ficha de Pokémon en MiniDex](docs/images/ficha-pokemon.png)

### Combate Champions VGC (Dobles 4v4)
![Combate Champions VGC Dobles 4v4 en MiniDex](docs/images/combate-vgc.png)

### Vista previa 6v6
![Vista previa 6v6 en Champions VGC en MiniDex](docs/images/vista-previa.png)

### Combate contra bot
![Configuración de combate contra bot en MiniDex](docs/images/combate-bot.png)

### Sala online (BO1 / BO3)
![Pantalla de Sala online en MiniDex](docs/images/sala-online.png)

### Creador de equipos
![Creador de equipos en MiniDex](docs/images/mis-equipos.png)

## Desarrollo local

```bash
pnpm install
pnpm run dev       # Desarrollo
pnpm run build     # Build en dist/
pnpm run preview   # Vista previa
```

Despliegue automático en GitHub Pages desde `main` ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

## Créditos y aviso legal

- Datos y sprites: [PokéAPI](https://pokeapi.co/) · Motor: [`@pkmn/sim` y `@pkmn/randoms`](https://github.com/pkmn/ps) (MIT) · Online P2P: [PeerJS](https://peerjs.com/) (MIT) · Build: [Vite](https://vite.dev/) (MIT) · Fondos, efectos y música clásica: [Pokémon Showdown](https://play.pokemonshowdown.com/).

MiniDex es un proyecto de fans sin ánimo de lucro, no afiliado a Nintendo, Creatures Inc., GAME FREAK inc. ni The Pokémon Company. Todos los derechos pertenecen a sus respectivos propietarios. Los equipos y ajustes se guardan únicamente en tu navegador.
