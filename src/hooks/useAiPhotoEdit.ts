import { useCallback, useEffect, useRef, useState } from 'react';
import { editCostumePhoto } from '../services/aiCostumeService';

/** 1 edición inicial + 3 regeneraciones por foto (spec crear_disfraz_desde_foto). */
export const MAX_EDITS_PER_PHOTO = 4;

/**
 * Edición con IA de una sola foto (Edge Function `edit-costume-photo`): guarda la versión editada,
 * cuántas ediciones van y el último error. La foto debe venir ya preparada con `prepareImageForAi`.
 */
export function useAiPhotoEdit() {
  const [edited, setEdited] = useState<File | null>(null);
  const [editsDone, setEditsDone] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const runEdit = useCallback(async (photo: File) => {
    setIsEditing(true);
    setError('');
    try {
      const result = await editCostumePhoto(photo);
      if (!isMounted.current) return;
      setEdited(result);
      setEditsDone((count) => count + 1);
    } catch (editError) {
      if (!isMounted.current) return;
      setError(editError instanceof Error ? editError.message : String(editError));
    } finally {
      if (isMounted.current) setIsEditing(false);
    }
  }, []);

  const reset = useCallback(() => {
    setEdited(null);
    setEditsDone(0);
    setError('');
  }, []);

  return {
    edited,
    editsDone,
    isEditing,
    error,
    setError,
    runEdit,
    reset,
    regenerationsLeft: Math.max(0, MAX_EDITS_PER_PHOTO - editsDone),
  };
}
