# Cargar fotos de la galería con edición de IA (formulario de disfraz)

## Contexto

Hoy hay dos formas de agregar fotos a un disfraz y solo una pasa por la IA:

1. **"Nuevo disfraz desde foto"** ([`src/views/admin/CrearDesdeFoto.tsx`](../../../src/views/admin/CrearDesdeFoto.tsx)): "Tomar foto" y "Elegir de la galería" llaman a `handleSelectPhoto` → `prepareImageForAi` → `editCostumePhoto` (Edge Function `edit-costume-photo` → `POST https://api.openai.com/v1/images/edits`) → `toCatalogImage` (800 × 1067). La foto queda con el fondo de estudio del catálogo. Solo admite una foto.
2. **"Cargar imagenes"**, en la sección "Galería de imágenes" del formulario del disfraz ([`src/views/Admin.tsx`](../../../src/views/Admin.tsx), `handleUploadImages`): admite varias fotos y las sube directo con `uploadCostumeImage` ([`src/services/adminService.ts`](../../../src/services/adminService.ts)), que solo las comprime. **No pasa por OpenAI.**

Por eso, solo la foto principal de un disfraz nuevo creado con el asistente sale con el estilo de catálogo. Las fotos adicionales, y cualquier foto de un disfraz que ya existe, quedan como se tomaron. La spec [`crear_disfraz_desde_foto`](../specs_done/crear_disfraz_desde_foto.spec.md) dejó esto fuera de alcance a propósito ("Varias fotos por disfraz en el mismo flujo").

## Objetivo

Agregar en la galería del formulario de un disfraz (nuevo ya guardado o existente) una opción para **seleccionar varias fotos de la galería del dispositivo a la vez** y obtenerlas editadas por la IA **con el mismo flujo que ya usa "Tomar foto"**: misma función, mismo prompt, mismo post-proceso, misma revisión "Original / Editada" y mismo límite de regeneraciones por foto. Luego, guardar en la galería las que el admin apruebe. Esto no reemplaza la carga directa actual.

## Decisiones

- **Se reutiliza el flujo existente, no se duplica.** Cada foto se edita con `prepareImageForAi` → `editCostumePhoto` → `toCatalogImage` y la Edge Function `edit-costume-photo`, sin cambios en el backend.
- **Selección múltiple.** El selector permite elegir varias fotos en una sola acción, hasta un máximo de **10 por lote** (constante `MAX_AI_BATCH`). Si se eligen más, se toman las 10 primeras y se avisa: "Elegiste N fotos; vamos a editar las primeras 10."
- **Revisión foto por foto.** Las fotos se editan en lote, pero cada una se aprueba, se regenera o se descarta por separado antes de guardar.
- **Es una opción, no un reemplazo.** "Cargar imagenes" (subida directa, sin IA) sigue igual. La nueva opción es un botón aparte.
- **Nada se guarda sin aprobar.** Solo se suben a Supabase las fotos aprobadas, cuando el admin toca "Guardar en la galería".

## Alcance

### 1. Extraer la lógica de edición para reutilizarla
- Sacar de `CrearDesdeFoto.tsx` la lógica del paso `'editar'` a un hook y/o componente reutilizable (ej. `src/components/admin/EditarFotoConIa.tsx`): `runEdit`, el contador de ediciones (`MAX_EDITS_PER_PHOTO = 4`: 1 edición inicial + 3 regeneraciones), el estado de espera, el selector "Editada / Original" y las acciones "Regenerar (N intentos)" e "Intentar de nuevo".
- El componente debe poder mostrarse en su tamaño actual (asistente) y en una versión compacta por foto (lote).
- `CrearDesdeFoto.tsx` pasa a usarlo sin cambiar su comportamiento ni sus textos.

### 2. Nuevo botón en "Galería de imágenes"
- Junto a "Cargar imagenes", agregar un botón **"Cargar con IA"** (ícono `Sparkles` o `ImagePlus` de Lucide, según `DESIGN.md`).
- Abre la galería del celular o el selector de archivos con `<input type="file" accept="image/*" multiple>`, sin `capture`. (`accept="image/*"` permite fotos HEIC del iPhone, que `prepareImageForAi` convierte a JPG).
- Mismas condiciones de habilitación que "Cargar imagenes": deshabilitado si no hay `selectedCostumeId` o si hay una subida o un lote en curso.

### 3. Modal de edición por lote
- Al elegir las fotos se abre un modal de pantalla completa en móvil (mismo patrón visual que `CrearDesdeFoto`: `role="dialog"`, `aria-modal`). Título sugerido: "Editar fotos con IA".
- Cada foto pasa por `prepareImageForAi` y luego por `editCostumePhoto`. Las ediciones corren **de a 2 en paralelo** (constante `AI_EDIT_CONCURRENCY = 2`) para no saturar la función ni el límite por hora. Las demás esperan en cola.
- El modal muestra una lista o cuadrícula con una tarjeta por foto y su estado:
  - **En espera** → **Editando…** → **Lista para revisar**, o **Error** (con "Intentar de nuevo").
  - En "Lista para revisar": vista "Editada / Original", **Aprobar**, **Regenerar (N intentos)** y **Descartar**.
- Las fotos se pueden revisar a medida que terminan, sin esperar a que termine todo el lote.
- Encabezado con el progreso: "X de N editadas · Y aprobadas".
- Mensajes de espera y error iguales a los del asistente (tono de `DESIGN.md` §3).
- **Límite por hora:** si `edit-costume-photo` responde 429, se detienen las ediciones pendientes, que quedan como "Pendiente: llegaste al límite por hora". Las fotos ya editadas se pueden aprobar y guardar igual.

### 4. Guardado
- Botón **"Guardar en la galería (Y)"**, habilitado cuando hay al menos una foto aprobada y ninguna edición en curso.
- Sube las fotos aprobadas, en el orden en que se eligieron, con `uploadCostumeImage(selectedCostumeId, editedFile, { makePrimary, altText: form.name })`. Se reutiliza la cola de subida de `handleUploadImages` (`UPLOAD_CONCURRENCY`, estados "Subiendo… / Listo / Error").
- Foto principal: misma regla que hoy. Si el disfraz no tenía imágenes, la primera foto aprobada queda como principal.
- Al terminar: recargar la galería (`loadImages`), cerrar el modal y mostrar el toast "N fotos editadas con IA agregadas a la galería." Si alguna subida falla, el modal sigue abierto con esas fotos marcadas, para reintentar sin gastar otra edición.

### 5. Cancelar
- Cerrar o cancelar el modal no sube nada.
- Si hay fotos ya editadas sin guardar, pedir confirmación con `ConfirmDialog`: "Tienes N fotos editadas sin guardar. Si sales, se pierden." Escape se comporta igual.
- Al cancelar se detienen las ediciones que estén en cola. Las que ya están en curso terminan en el servidor, pero su resultado se ignora.

### Fuera de alcance
- Cambios en la Edge Function `edit-costume-photo`, en el prompt de catálogo o en el límite por hora.
- Selección múltiple en "Nuevo disfraz desde foto" (sigue siendo una foto).
- Re-editar con IA fotos que ya están guardadas en la galería.
- Opción "Tomar foto" (cámara) dentro de la galería del formulario.
- Reordenar las fotos dentro del modal (se reordenan después en la galería, como hoy).
- Extraer datos del disfraz (`extract-costume-data`) desde esta opción.

## Consideraciones
- **Costo:** cada foto del lote y cada regeneración consume créditos de OpenAI y suma al límite de 20 ediciones por hora por admin (`enforceHourlyLimit(ctx, 'photo_edit', 20)`), compartido con el asistente "Desde foto". Un lote de 10 fotos usa la mitad del límite antes de regenerar. El modal debe indicarlo antes de empezar: "Cada foto usa una edición de IA (máximo 20 por hora)."
- **Tiempo:** cada edición puede tardar decenas de segundos; con 2 en paralelo, un lote de 10 puede tardar varios minutos. El modal debe pedir no cerrar la pantalla mientras edita.
- **Privacidad:** igual que en el asistente. Las fotos solo se envían a OpenAI para editarlas; no se guardan los originales.

## Criterios de aceptación
- En el formulario de un disfraz guardado, "Cargar con IA" permite elegir varias fotos a la vez (hasta 10) de la galería del celular o del computador.
- Cada foto se edita con el mismo tratamiento que "Tomar foto" en "Nuevo disfraz desde foto" (misma función, mismo prompt, 3:4, 800 × 1067 px).
- Cada foto se puede comparar con su original, regenerar hasta 3 veces, aprobar o descartar por separado.
- "Guardar en la galería" sube solo las aprobadas, en el orden elegido. Si el disfraz no tenía imágenes, la primera aprobada queda como principal.
- Si se alcanza el límite por hora, las fotos ya editadas se pueden guardar y las pendientes se marcan sin error genérico.
- Cancelar en cualquier momento no sube nada a Supabase Storage ni crea filas en `costume_images`. Si hay fotos editadas sin guardar, se pide confirmación.
- "Cargar imagenes" (subida directa múltiple) y "Nuevo disfraz desde foto" siguen funcionando igual.
- `npm run lint` y `npm run build` sin errores; experiencia móvil intacta (checklist de `AGENTS.md` §3).
