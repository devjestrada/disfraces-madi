# Mover la leyenda "Precio de referencia" al final del catálogo

## Contexto

En la página del catálogo ([`src/views/Catalogo.tsx`](../../../src/views/Catalogo.tsx)), la tarjeta `#presupuesto-notice-banner` aparece **arriba de la grilla de disfraces**, justo después de la barra "Mostrando X de Y disfraces". Contiene:

- Título: "Precio de referencia, confirmado en tu visita".
- Texto: los precios son de referencia, invitación a agendar la visita de fitting y "¡Escríbenos por WhatsApp para verificar disponibilidad y agendar tu cita!".
- Botón "Agendar por WhatsApp" (`trackWhatsAppClick({ source: 'catalog' })`).

En esa posición empuja la grilla hacia abajo, sobre todo en móvil, y retrasa el momento en que la clienta ve los disfraces.

## Objetivo

Mover la leyenda al **final del catálogo**, después de la grilla, para que los disfraces aparezcan primero y la leyenda funcione como cierre con llamado a agendar.

**Archivo afectado:** [`src/views/Catalogo.tsx`](../../../src/views/Catalogo.tsx)

## Alcance

### 1. Nueva posición
- Sacar `#presupuesto-notice-banner` de su posición actual (entre la barra de resultados y la grilla) y ubicarlo dentro de `<main id="catalogo-products-section">`, **después** del bloque condicional grilla / estado vacío.
- Se muestra en ambos casos: con resultados (debajo de la última fila de tarjetas) y sin resultados (debajo del mensaje "No se encontraron disfraces").

### 2. Sin cambios de contenido
- Se mantienen el texto, el ícono, el estilo, el `id`, el mensaje prellenado de WhatsApp y el tracking `source: 'catalog'`.
- La barra "Mostrando X de Y disfraces" sigue arriba de la grilla.

## Restricciones
- Los precios de alquiler y venta siguen visibles en cada tarjeta. La leyenda es un mensaje complementario y no reemplaza el precio (`AGENTS.md` §1).
- El CTA de WhatsApp de la leyenda se conserva; el botón flotante de WhatsApp no cambia (`AGENTS.md` §2).

## Criterios de aceptación
- Al entrar a `/catalogo`, después de la barra de resultados se ve directamente la grilla de disfraces.
- La leyenda "Precio de referencia, confirmado en tu visita" con su botón "Agendar por WhatsApp" aparece al final del catálogo, en desktop y en móvil, con resultados y sin resultados.
- El clic en "Agendar por WhatsApp" sigue registrándose con `source: 'catalog'`.
- `npm run lint` y `npm run build` sin errores; checklist de `AGENTS.md` §3.
