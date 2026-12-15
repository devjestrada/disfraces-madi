# Mover el acceso administrativo del Navbar al Footer

## Contexto

El acceso a `/admin` vive hoy en el `Navbar`, en dos lugares:

- **Desktop:** botón tipo "pill" con ícono `User` y el texto "Admin", separado del menú por un borde (`#nav-link-admin`, [`src/components/Navbar.tsx`](../../../src/components/Navbar.tsx), líneas 79-95).
- **Mobile:** link "Acceso administrativo" como primer elemento del drawer (líneas 119-128).

Ese acceso solo lo usa el personal de la tienda, pero ocupa espacio en la navegación pública, que debería centrarse en las clientas y en la conversión (catálogo y agendar cita por WhatsApp). La spec [`boton_admin_visibilidad`](../specs_done/boton_admin_visibilidad.spec.md) lo hizo más visible en el Navbar; esta spec revierte esa ubicación y lo lleva a un lugar discreto del Footer.

## Objetivo

Quitar el acceso administrativo del Navbar (desktop y mobile) y ponerlo en el Footer como un link discreto que el personal pueda encontrar, sin competir con la navegación pública ni con los CTA de WhatsApp.

**Archivos afectados:** [`src/components/Navbar.tsx`](../../../src/components/Navbar.tsx), [`src/components/Footer.tsx`](../../../src/components/Footer.tsx)

## Alcance

### 1. Quitar el acceso del Navbar
- Eliminar el bloque desktop (`#nav-link-admin` y su contenedor `pl-6 ml-2 border-l`).
- Eliminar el link "Acceso administrativo" del drawer mobile.
- Quitar lo que quede sin uso: la variable `isAdminActive` y el import del ícono `User`.
- El resto del Navbar (logo, `navItems`, línea activa animada, menú hamburguesa) no cambia. Verificar que el menú desktop siga bien alineado sin el bloque eliminado.

### 2. Agregar el acceso en el Footer
- Ubicación: en la barra inferior (`#footer-bottom-bar`), junto al texto de copyright. **No** dentro de la columna "Nuestra Tienda", que es navegación pública.
- Elemento: `<Link to="/admin" id="footer-link-admin">` con el texto "Acceso administrativo" y, opcionalmente, el ícono `User` de Lucide en tamaño pequeño, coherente con el resto de la barra inferior (`text-xs`).
- Estilo discreto, del mismo nivel que el copyright: `text-[#fff8f5]/50`, con hover a `#fdc003` como los demás links del Footer. Sin fondo, sin borde tipo botón.
- Accesible: área táctil mínima de 44 px de alto en móvil y foco visible con teclado.

### 3. Sin cambios en
- La ruta `/admin`, la redirección desde `#admin` en [`src/App.tsx`](../../../src/App.tsx) y el login del panel.
- El botón flotante de WhatsApp y los CTA de conversión.

## Restricciones
- El link del Footer no debe ser más visible que los links públicos del Footer ni que los CTA de WhatsApp (`AGENTS.md` §1 y §2).
- Colores, tamaños e íconos según `DESIGN.md`; no se introducen valores nuevos.

## Criterios de aceptación
- En desktop y mobile, el Navbar ya no muestra ningún acceso a `/admin`.
- En todas las páginas públicas, el Footer muestra "Acceso administrativo" en la barra inferior y lleva a `/admin`.
- `/admin` y `/#admin` siguen funcionando igual.
- El Navbar se ve bien alineado en desktop y el drawer mobile empieza directamente con "Inicio".
- `npm run lint` y `npm run build` sin errores; checklist de `AGENTS.md` §3 (WhatsApp visible, navegación y experiencia móvil intactas).
