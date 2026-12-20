# DataFlow Studio: guía para Claude Code

Juego web educativo sobre arquitecturas Big Data. Aplicación estática en GitHub Pages, sin servidor ni base de datos. Responde en español.

## Reglas
- Trabaja por hitos y no adelantes funciones de entregas posteriores.
- Escribe las pruebas del motor antes que el motor. Ejecuta las pruebas antes de dar algo por terminado.
- Nunca cambies un valor esperado para que pase una prueba. Muestra el antes y el después y espera aprobación.
- El motor es determinista: sin azar, sin fecha actual y sin dependencias de la interfaz. Calcula sin redondear.
- Nada de claves, analítica de terceros ni envío de datos.
- Este repositorio es público. No añadas documentos internos, material del curso ni referencias a él.
- No hagas push ni publiques sin que se pida.

## Módulos (`src/`)

| Módulo | Puede importar |
|---|---|
| `domain` | Nada |
| `catalog`, `content`, `persistence` | `domain` |
| `validation`, `simulation`, `scenarios` | `domain`, `catalog` |
| `evaluation` | `domain`, `validation`, `simulation` |
| `playback` | `domain`, `simulation` |
| `effects` | `domain`, `playback` |
| `learning` | `domain`, `content` |
| `classroom` | `domain`, `content`, `evaluation`, `persistence` |
| `ui` | Todos |

## Estilo
- TypeScript estricto, sin `any`.
- Nombres del dominio en español. Textos visibles fuera del código de la interfaz.
- Los textos importados se muestran como texto, nunca como HTML.
- Todo funciona con teclado, respeta `prefers-reduced-motion` y no depende solo del color.

## Rendimiento
60 fotogramas por segundo con 40 nodos, 60 conexiones y 600 partículas; 30 o más al arrastrar. Simulación en menos de 50 ms.

## Comandos
Se completará al crear el proyecto: instalar, desarrollo, pruebas, revisión de tipos y compilación.
