import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, RefreshCw, Sparkles, Trash2, Undo2, X } from 'lucide-react';
import ConfirmDialog from '../../components/ConfirmDialog';
import EditarFotoConIa from '../../components/admin/EditarFotoConIa';
import { MAX_EDITS_PER_PHOTO } from '../../hooks/useAiPhotoEdit';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { AiLimitError, editCostumePhoto } from '../../services/aiCostumeService';
import { prepareImageForAi } from '../../utils/imageOptimization';

/** Máximo de fotos por lote (spec carga_galeria_con_edicion_ia). */
export const MAX_AI_BATCH = 10;
/** Ediciones con IA en paralelo; el resto espera en cola. */
const AI_EDIT_CONCURRENCY = 2;
/** Límite de la Edge Function `edit-costume-photo` (solo para los mensajes). */
const AI_HOURLY_LIMIT = 20;

type ItemStatus = 'queued' | 'editing' | 'ready' | 'error' | 'limit';
type Decision = 'pending' | 'approved' | 'discarded';

interface BatchItem {
  id: string;
  source: File;
  prepared: File | null;
  edited: File | null;
  editsDone: number;
  status: ItemStatus;
  error: string;
  decision: Decision;
  saved: boolean;
  saveError: string;
}

interface CargarConIaLoteProps {
  /** Fotos elegidas en la galería; se toman las primeras `MAX_AI_BATCH`. */
  files: File[];
  onCancel: () => void;
  /**
   * Sube las fotos aprobadas, en orden, y devuelve si cada una quedó guardada. Si todas se guardan,
   * el panel cierra este modal.
   */
  onSave: (files: File[]) => Promise<boolean[]>;
}

function plural(count: number, singular: string, pluralForm: string) {
  return count === 1 ? singular : pluralForm;
}

export default function CargarConIaLote({ files, onCancel, onSave }: CargarConIaLoteProps) {
  const selected = useMemo(() => files.slice(0, MAX_AI_BATCH), [files]);
  const skipped = files.length - selected.length;

  const [items, setItemsState] = useState<BatchItem[]>(() =>
    selected.map((file) => ({
      id: crypto.randomUUID(),
      source: file,
      prepared: null,
      edited: null,
      editsDone: 0,
      status: 'queued',
      error: '',
      decision: 'pending',
      saved: false,
      saveError: '',
    }))
  );
  const [started, setStarted] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // La cola trabaja con refs para no depender de renders viejos en las promesas.
  const itemsRef = useRef(items);
  const running = useRef(0);
  const limitHit = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const setItems = useCallback((updater: (list: BatchItem[]) => BatchItem[]) => {
    itemsRef.current = updater(itemsRef.current);
    setItemsState(itemsRef.current);
  }, []);

  const patchItem = useCallback(
    (id: string, patch: Partial<BatchItem> | ((item: BatchItem) => Partial<BatchItem>)) => {
      setItems((list) =>
        list.map((item) => (item.id === id ? { ...item, ...(typeof patch === 'function' ? patch(item) : patch) } : item))
      );
    },
    [setItems]
  );

  function pump() {
    if (limitHit.current || !alive.current) return;
    while (running.current < AI_EDIT_CONCURRENCY) {
      const next = itemsRef.current.find((item) => item.status === 'queued');
      if (!next) return;
      void editItem(next.id);
    }
  }

  async function editItem(id: string) {
    const current = itemsRef.current.find((item) => item.id === id);
    if (!current) return;
    running.current += 1;
    patchItem(id, { status: 'editing', error: '' });
    try {
      let prepared = current.prepared;
      if (!prepared) {
        try {
          prepared = await prepareImageForAi(current.source);
        } catch {
          throw new Error('No pudimos leer esta foto. Descártala o intenta con otra.');
        }
        if (!alive.current) return;
        patchItem(id, { prepared });
      }
      const edited = await editCostumePhoto(prepared);
      if (!alive.current) return;
      patchItem(id, (item) => ({ status: 'ready', edited, editsDone: item.editsDone + 1, decision: 'pending' }));
    } catch (editError) {
      if (!alive.current) return;
      const message = editError instanceof Error ? editError.message : String(editError);
      if (editError instanceof AiLimitError) {
        // Se detiene la cola: las fotos sin editar quedan pendientes; las ya editadas se pueden guardar.
        limitHit.current = true;
        setLimitReached(true);
        setItems((list) =>
          list.map((item) => {
            if (item.id !== id && item.status !== 'queued') return item;
            return item.edited ? { ...item, status: 'ready' } : { ...item, status: 'limit', error: '' };
          })
        );
      } else {
        patchItem(id, (item) => ({ status: item.edited ? 'ready' : 'error', error: message }));
      }
    } finally {
      running.current -= 1;
      pump();
    }
  }

  /** Reintento o regeneración pedida por el admin: vuelve a la cola, aunque antes se hubiera llegado al límite. */
  const requeue = (id: string) => {
    limitHit.current = false;
    setLimitReached(false);
    patchItem(id, { status: 'queued', error: '', decision: 'pending', saveError: '' });
    pump();
  };

  const start = () => {
    setStarted(true);
    pump();
  };

  const editedCount = items.filter((item) => item.edited).length;
  const approvedCount = items.filter((item) => item.decision === 'approved').length;
  const toSaveCount = items.filter((item) => item.decision === 'approved' && !item.saved).length;
  const inProgress = items.some((item) => item.status === 'queued' || item.status === 'editing');
  const unsavedCount = items.filter((item) => item.edited && !item.saved && item.decision !== 'discarded').length;

  const handleSave = async () => {
    const toSave = itemsRef.current.filter((item) => item.decision === 'approved' && !item.saved && item.edited);
    if (toSave.length === 0) return;
    setIsSaving(true);
    try {
      const results = await onSave(toSave.map((item) => item.edited as File));
      if (!alive.current) return;
      setItems((list) =>
        list.map((item) => {
          const index = toSave.findIndex((saved) => saved.id === item.id);
          if (index === -1) return item;
          return results[index]
            ? { ...item, saved: true, saveError: '' }
            : { ...item, saveError: 'No se pudo guardar esta foto. Intenta de nuevo.' };
        })
      );
    } finally {
      if (alive.current) setIsSaving(false);
    }
  };

  const requestClose = useCallback(() => {
    if (isSaving) return;
    if (unsavedCount > 0) {
      setConfirmOpen(true);
      return;
    }
    onCancel();
  }, [isSaving, unsavedCount, onCancel]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !confirmOpen) {
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmOpen, requestClose]);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-[#FFF8F5]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lote-ia-titulo"
    >
      <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-4 sm:pt-8">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 id="lote-ia-titulo" className="font-serif text-[28px] font-semibold leading-[1.25] text-[#1A1418]">
              Editar fotos con IA
            </h2>
            {started ? (
              <p className="mt-2 font-mono text-sm text-[#5C5257]" aria-live="polite">
                {editedCount} de {items.length} {plural(items.length, 'editada', 'editadas')} · {approvedCount}{' '}
                {plural(approvedCount, 'aprobada', 'aprobadas')}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={isSaving}
            aria-label="Cerrar"
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#5C5257] transition-colors duration-150 ease-out hover:text-[#A8001A] disabled:opacity-40"
          >
            <X size={22} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        {!started ? (
          <section className="mt-6 max-w-xl space-y-4" aria-label="Antes de empezar">
            <p className="text-base leading-[1.7] text-[#1A1418]">
              Vas a editar {selected.length} {plural(selected.length, 'foto', 'fotos')} con IA para dejarlas con el fondo
              de estudio del catálogo. Después revisas cada una y guardas las que te gusten.
            </p>
            {skipped > 0 ? (
              <div role="status" className="rounded-xl border border-[#1A1418]/15 bg-white p-4 text-sm text-[#1A1418]">
                Elegiste {files.length} fotos; vamos a editar las primeras {MAX_AI_BATCH}.
              </div>
            ) : null}
            <div className="rounded-xl border border-[#FDC003]/50 bg-[#FDC003]/15 p-4 text-sm leading-[1.6] text-[#1A1418]">
              Cada foto usa una edición de IA (máximo {AI_HOURLY_LIMIT} por hora, contando las regeneraciones y las del
              asistente "Desde foto"). Editar todo el lote puede tardar varios minutos.
            </div>
            <button
              type="button"
              onClick={start}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#A8001A] text-base font-medium text-[#FFF8F5] transition-colors duration-150 ease-out hover:bg-[#860015]"
            >
              <Sparkles size={20} strokeWidth={1.75} aria-hidden="true" />
              Editar {selected.length} {plural(selected.length, 'foto', 'fotos')} con IA
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="flex min-h-11 w-full items-center justify-center text-sm font-medium text-[#A8001A]"
            >
              Cancelar
            </button>
          </section>
        ) : (
          <>
            {limitReached ? (
              <div role="alert" className="mt-5 rounded-xl border border-[#B3261E]/30 bg-[#FDECEA] p-4 text-sm font-medium text-[#8C1D18]">
                Llegaste al límite de {AI_HOURLY_LIMIT} ediciones por hora. Puedes guardar las fotos que ya están listas;
                las demás quedan pendientes para intentarlo más tarde.
              </div>
            ) : null}
            {inProgress ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-[#5C5257]">
                <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" className="animate-spin text-[#A8001A]" />
                Estamos editando tus fotos. Puede tardar varios minutos; no cierres esta pantalla.
              </p>
            ) : null}

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item, index) => (
                <LoteItemCard
                  key={item.id}
                  item={item}
                  index={index}
                  locked={isSaving}
                  onRetry={() => requeue(item.id)}
                  onRegenerate={() => item.editsDone < MAX_EDITS_PER_PHOTO && requeue(item.id)}
                  onApprove={() => patchItem(item.id, { decision: 'approved' })}
                  onUnapprove={() => patchItem(item.id, { decision: 'pending', saveError: '' })}
                  onDiscard={() => patchItem(item.id, { decision: 'discarded', saveError: '' })}
                  onRestore={() => patchItem(item.id, { decision: 'pending' })}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {started ? (
        <div className="fixed inset-x-0 bottom-0 border-t border-[#1A1418]/10 bg-[#FFF8F5]/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
            {inProgress && toSaveCount > 0 ? (
              <p className="text-xs text-[#5C5257] sm:order-first sm:mr-auto">
                Espera a que terminen las ediciones para guardar.
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={toSaveCount === 0 || inProgress || isSaving}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#A8001A] px-6 text-base font-medium text-[#FFF8F5] transition-colors duration-150 ease-out hover:bg-[#860015] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {isSaving ? (
                <>
                  <RefreshCw size={20} strokeWidth={1.75} aria-hidden="true" className="animate-spin" />
                  Guardando...
                </>
              ) : (
                `Guardar en la galería (${toSaveCount})`
              )}
            </button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title="¿Salir sin guardar?"
        message={`Tienes ${unsavedCount} ${plural(unsavedCount, 'foto editada', 'fotos editadas')} sin guardar. Si sales, se pierden.`}
        confirmLabel="Salir sin guardar"
        cancelLabel="Seguir revisando"
        destructive
        onConfirm={() => {
          setConfirmOpen(false);
          onCancel();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

interface LoteItemCardProps {
  item: BatchItem;
  index: number;
  locked: boolean;
  onRetry: () => void;
  onRegenerate: () => void;
  onApprove: () => void;
  onUnapprove: () => void;
  onDiscard: () => void;
  onRestore: () => void;
}

function LoteItemCard({
  item,
  index,
  locked,
  onRetry,
  onRegenerate,
  onApprove,
  onUnapprove,
  onDiscard,
  onRestore,
}: LoteItemCardProps) {
  const originalUrl = useObjectUrl(item.prepared);
  const editedUrl = useObjectUrl(item.edited);
  const busy = item.status === 'editing' ? 'editing' : item.status === 'queued' ? 'queued' : null;
  const regenerationsLeft = Math.max(0, MAX_EDITS_PER_PHOTO - item.editsDone);
  const isDiscarded = item.decision === 'discarded';

  const badge = item.saved
    ? { label: 'Guardada', className: 'bg-[#EAF8EE] text-[#1B6F3A]' }
    : isDiscarded
      ? { label: 'Descartada', className: 'bg-[#1A1418]/10 text-[#5C5257]' }
      : item.status === 'editing'
        ? { label: 'Editando...', className: 'bg-[#A8001A]/10 text-[#A8001A]' }
        : item.status === 'queued'
          ? { label: 'En espera', className: 'bg-[#1A1418]/10 text-[#5C5257]' }
          : item.status === 'error'
            ? { label: 'Error', className: 'bg-[#FDECEA] text-[#8C1D18]' }
            : item.status === 'limit'
              ? { label: 'Pendiente', className: 'bg-[#FDC003]/25 text-[#1A1418]' }
              : item.decision === 'approved'
                ? { label: 'Aprobada', className: 'bg-[#EAF8EE] text-[#1B6F3A]' }
                : { label: 'Lista para revisar', className: 'bg-[#FDC003]/25 text-[#1A1418]' };

  return (
    <article
      className={`space-y-3 rounded-2xl border bg-white p-3 shadow-sm ${
        item.decision === 'approved' && !item.saved ? 'border-[#1B6F3A]/40' : 'border-[#1A1418]/10'
      }`}
      aria-label={`Foto ${index + 1}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-medium text-[#1A1418]">Foto {index + 1}</span>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge.className}`}>{badge.label}</span>
      </div>

      {isDiscarded ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#1A1418]/5 px-3 py-2">
          <span className="text-sm text-[#5C5257]">No se guardará.</span>
          <button
            type="button"
            onClick={onRestore}
            disabled={locked}
            className="flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#A8001A] disabled:opacity-50"
          >
            <Undo2 size={16} strokeWidth={1.75} aria-hidden="true" />
            Deshacer
          </button>
        </div>
      ) : (
        <>
          <EditarFotoConIa
            variant="compact"
            originalUrl={originalUrl}
            editedUrl={editedUrl}
            busy={busy}
            regenerationsLeft={regenerationsLeft}
            onRegenerate={!item.saved && item.decision === 'pending' && !locked ? onRegenerate : undefined}
            onRetry={(item.status === 'error' || item.status === 'limit') && !locked ? onRetry : undefined}
            primaryAction={
              item.saved ? null : item.decision === 'approved' ? (
                <button
                  type="button"
                  onClick={onUnapprove}
                  disabled={locked}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#1B6F3A]/40 bg-white text-sm font-medium text-[#1B6F3A] disabled:opacity-50"
                >
                  <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                  Aprobada · Quitar aprobación
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onApprove}
                  disabled={locked}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#A8001A] text-sm font-medium text-[#FFF8F5] transition-colors duration-150 ease-out hover:bg-[#860015] disabled:opacity-50"
                >
                  <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                  Aprobar
                </button>
              )
            }
          />
          {item.status === 'limit' ? (
            <p className="text-xs leading-[1.5] text-[#5C5257]">Pendiente: llegaste al límite por hora.</p>
          ) : null}
          {item.error ? (
            <p role="alert" className="text-xs font-medium leading-[1.5] text-[#8C1D18]">
              {item.error}
            </p>
          ) : null}
          {item.saveError ? (
            <p role="alert" className="text-xs font-medium leading-[1.5] text-[#8C1D18]">
              {item.saveError}
            </p>
          ) : null}
          {!item.saved && !busy && !locked ? (
            <button
              type="button"
              onClick={onDiscard}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 text-sm font-medium text-[#5C5257] hover:text-[#A8001A]"
            >
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              Descartar
            </button>
          ) : null}
        </>
      )}
    </article>
  );
}
