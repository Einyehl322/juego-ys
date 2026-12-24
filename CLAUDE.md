# AFTERDUSK

El juego se llama AFTERDUSK; Puerto Ceniza es la ciudad donde ocurre.

Supervivencia zombie cooperativa para 2 en iPhone (PWA). `DISENO.md` es la fuente de verdad: si contradice al código, pregunta antes de seguir.

## Arquitectura (no negociable)
1. `src/sim/` no importa Three.js ni toca el DOM. Paso fijo de 20 ticks por segundo.
2. `src/render/` solo lee el estado e interpola entre ticks.
3. Todo el estado se puede convertir a JSON. La aleatoriedad usa semilla, nunca `Math.random` en la simulación.
4. Los jugadores envían comandos; solo la simulación cambia el estado.
5. La red va detrás de `NetworkTransport` (`LocalTransport`, `PeerTransport`).
6. Los valores de balance viven en `src/data/`.
7. La simulación tiene pruebas con Vitest.

## Forma de trabajo
- Explicar en español simple: quien dirige es principiante, usa Windows y no tiene Mac.
- Antes de cada fase: plan corto y esperar aprobación. No pasar de fase sin probar en un iPhone real.
- Pasos pequeños, un commit por paso que funcione. Al terminar: qué probar y qué debería verse.
- No adelantar fases futuras ni tomar decisiones que las impidan. Ante una duda de diseño, preguntar.
- Todo texto visible va en `src/i18n/` (español por defecto, inglés opcional).
- Arte, nombres y textos originales. Todo recurso externo se anota en `CREDITOS.md` con su licencia.

## Comandos
`npm run dev` · `npm test` · `npm run lint` · `npm run build`
