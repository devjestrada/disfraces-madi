import { useEffect, useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface EditarFotoConIaProps {
  /** Foto original ya preparada (puede estar vacía mientras se prepara). */
  originalUrl: string;
  /** Última versión editada por la IA; vacía si todavía no hay ninguna. */
  editedUrl: string;
  /** `editing`: la IA está trabajando. `queued`: espera turno en un lote. */
  busy: 'editing' | 'queued' | null;
  regenerationsLeft: number;
  /** Si no se pasa, no se ofrece regenerar (por ejemplo, una foto ya aprobada). */
  onRegenerate?: () => void;
  /** Se ofrece cuando todavía no hay versión editada y no se está editando. */
  onRetry?: () => void;
  /** Acción principal (p. ej. "Usar esta foto" o "Aprobar"), entre el selector y "Regenerar". */
  primaryAction?: ReactNode;
  /** `full`: asistente "Desde foto". `compact`: tarjeta de un lote. */
  variant?: 'full' | 'compact';
}

/**
 * Revisión de una foto editada con IA: vista "Editada / Original", estado de espera y acciones para
 * regenerar o reintentar. Lo comparten el asistente "Nuevo disfraz desde foto" y "Cargar con IA".
 */
export default function EditarFotoConIa({
  originalUrl,
  editedUrl,
  busy,
  regenerationsLeft,
  onRegenerate,
  onRetry,
  primaryAction,
  variant = 'full',
}: EditarFotoConIaProps) {
  const [showOriginal, setShowOriginal] = useState(false);
  const compact = variant === 'compact';
  const hasEdited = Boolean(editedUrl);
  const isBusy = busy !== null;

  // Cada versión nueva se muestra primero como "Editada".
  useEffect(() => {
    setShowOriginal(false);
  }, [editedUrl]);

  return (
    <>
      <div
        className={`relative mx-auto aspect-[3/4] w-full overflow-hidden border border-[#1A1418]/10 bg-[#E8E8E8] ${
          compact ? 'rounded-xl' : 'max-w-sm rounded-2xl'
        }`}
      >
        {(showOriginal || !editedUrl) && originalUrl ? (
          <img src={originalUrl} alt="Foto original del disfraz" className="h-full w-full object-contain" />
        ) : null}
        {!showOriginal && editedUrl ? (
          <img src={editedUrl} alt="Foto del disfraz editada con fondo de estudio" className="h-full w-full object-contain" />
        ) : null}
        {isBusy ? (
          compact ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#FFF8F5]/85 px-4 text-center">
              {busy === 'editing' ? (
                <>
                  <RefreshCw size={22} strokeWidth={1.75} aria-hidden="true" className="animate-spin text-[#A8001A]" />
                  <p className="text-sm font-medium text-[#1A1418]">Editando con IA...</p>
                </>
              ) : (
                <p className="text-sm font-medium text-[#5C5257]">En espera</p>
              )}
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#FFF8F5]/85 px-6 text-center">
              <RefreshCw size={28} strokeWidth={1.75} aria-hidden="true" className="animate-spin text-[#A8001A]" />
              <p className="text-base font-medium text-[#1A1418]">Estamos dejando tu foto lista para el catálogo...</p>
              <p className="text-sm text-[#5C5257]">Puede tardar hasta un par de minutos. No cierres esta pantalla.</p>
            </div>
          )
        ) : null}
      </div>

      {hasEdited && !isBusy ? (
        <>
          <div role="group" aria-label="Ver foto" className="mx-auto flex w-fit rounded-lg border border-[#1A1418]/20 p-1">
            {[
              { label: 'Editada', value: false },
              { label: 'Original', value: true },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={showOriginal === option.value}
                onClick={() => setShowOriginal(option.value)}
                className={`min-h-10 rounded-md font-medium ${compact ? 'px-3 text-xs' : 'px-4 text-sm'} ${
                  showOriginal === option.value ? 'bg-[#A8001A] text-[#FFF8F5]' : 'text-[#1A1418]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {primaryAction}
          {onRegenerate ? (
            regenerationsLeft > 0 ? (
              <button
                type="button"
                onClick={onRegenerate}
                className={`flex w-full items-center justify-center gap-2 border border-[#1A1418]/20 bg-white font-medium text-[#1A1418] ${
                  compact ? 'min-h-11 rounded-lg text-sm' : 'min-h-12 rounded-xl text-base'
                }`}
              >
                <RefreshCw size={compact ? 16 : 20} strokeWidth={1.75} aria-hidden="true" />
                {compact
                  ? `Regenerar (${regenerationsLeft})`
                  : `Regenerar (${regenerationsLeft} ${regenerationsLeft === 1 ? 'intento' : 'intentos'})`}
              </button>
            ) : (
              <p className={`text-center text-[#5C5257] ${compact ? 'text-xs leading-[1.5]' : 'text-sm leading-[1.6]'}`}>
                {compact
                  ? 'Ya usaste las 3 regeneraciones de esta foto.'
                  : 'Ya regeneraste 3 veces. Si todavía no te convence, prueba con otra foto.'}
              </p>
            )
          ) : null}
        </>
      ) : null}

      {!isBusy && !hasEdited && onRetry ? (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onRetry}
            className={`flex w-full items-center justify-center gap-2 bg-[#A8001A] font-medium text-[#FFF8F5] ${
              compact ? 'min-h-11 rounded-lg text-sm' : 'min-h-12 rounded-xl text-base'
            }`}
          >
            <RefreshCw size={compact ? 16 : 20} strokeWidth={1.75} aria-hidden="true" />
            Intentar de nuevo
          </button>
        </div>
      ) : null}
    </>
  );
}
