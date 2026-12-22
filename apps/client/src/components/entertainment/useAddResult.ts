import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { useAddFromCatalog } from '@/hooks/useEntertainment';
import type { SearchItem } from '@/types/entertainment';

/** Adicionar of one catalog result: the entry starts as PLANNED, with one Idempotency-Key per attempt. */
export function useAddResult(item: SearchItem) {
  const navigate = useNavigate();
  const add = useAddFromCatalog(path => void navigate(path));
  const attempt = useCreationAttempt();
  const [pending, setPending] = useState(false);

  async function onAdd() {
    const { key } = attempt.prepare(item.ref);
    setPending(true);
    const result = await add(item, key);
    setPending(false);
    if (result.ok) attempt.reset(); else attempt.failed(result.error);
  }

  return { pending, onAdd };
}
