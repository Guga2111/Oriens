import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { WorkSelect } from '@/components/common/WorkSelect';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { useCollectionActions, useCollections } from '@/hooks/useEntertainmentCollections';
import {
  COLLECTION_DESCRIPTION_MAX, COLLECTION_NAME_MAX, collectionInput, collectionNameError,
} from '@/lib/entertainment-collections';
import { workError } from '@/lib/work-form';
import type { LibraryEntry, MediaCollection } from '@/types/entertainment';

/**
 * Nova coleção asks only for the name; editing also changes the description shown under it. Creation keeps its
 * Idempotency-Key until it succeeds, so a retry after a dropped answer never creates a second collection.
 */
export function CollectionFormDialog({ collection, onClose, onCreated }: {
  /** The collection to edit; without one, a new collection. */
  collection?: MediaCollection;
  onClose: () => void;
  onCreated?: (created: MediaCollection) => void;
}) {
  const id = useId();
  const actions = useCollectionActions();
  const attempt = useCreationAttempt();
  const [name, setName] = useState(collection?.name ?? '');
  const [description, setDescription] = useState(collection?.description ?? '');
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const error = touched ? collectionNameError(name) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (collectionNameError(name)) return;
    setPending(true);
    setFailure(null);
    if (collection) {
      const outcome = await actions.edit(collection, collectionInput(name, description));
      setPending(false);
      if (outcome.ok) onClose();
      return;
    }
    const { body, key } = attempt.prepare(collectionInput(name, ''));
    const outcome = await actions.create(body, key);
    setPending(false);
    if (outcome.ok && outcome.result) {
      attempt.reset();
      onCreated?.(outcome.result);
      onClose();
    } else {
      attempt.failed(outcome.error);
      setFailure(workError(outcome.error));
    }
  }

  return (
    <ResponsiveDialog open onOpenChange={open => { if (!open) onClose(); }} title={collection ? 'Editar coleção' : 'Nova coleção'}
      footer={<>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" form={id} disabled={pending}>{collection ? 'Salvar' : 'Criar coleção'}</Button>
      </>}>
      <form id={id} noValidate onSubmit={event => void submit(event)}>
        <fieldset disabled={pending}>
          <FieldGroup>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor={`${id}-name`}>Nome</FieldLabel>
              <Input id={`${id}-name`} required autoFocus maxLength={COLLECTION_NAME_MAX} placeholder="Ex.: Clássicos para rever"
                value={name} onChange={event => setName(event.target.value)} aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-name-error` : undefined} />
              {error && <FieldError id={`${id}-name-error`}>{error}</FieldError>}
            </Field>
            {collection && (
              <Field>
                <FieldLabel htmlFor={`${id}-description`}>Descrição</FieldLabel>
                <Textarea id={`${id}-description`} maxLength={COLLECTION_DESCRIPTION_MAX} rows={3}
                  value={description} onChange={event => setDescription(event.target.value)} />
              </Field>
            )}
            {failure && <FieldError role="alert">{failure}</FieldError>}
          </FieldGroup>
        </fieldset>
      </form>
    </ResponsiveDialog>
  );
}

/** Excluir coleção: the entries stay in Minha lista with their cycles and records. */
export function RemoveCollectionDialog({ collection, onClose, onRemoved }: {
  collection: MediaCollection; onClose: () => void; onRemoved: () => void;
}) {
  const actions = useCollectionActions();
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    const outcome = await actions.remove(collection);
    setPending(false);
    if (outcome.ok) onRemoved();
    else onClose();
  }

  return (
    <AlertDialog open onOpenChange={open => { if (!open) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir a coleção {collection.name}?</AlertDialogTitle>
          <AlertDialogDescription>Os itens continuam na sua lista, com os ciclos e registros. Só o agrupamento é apagado.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={event => { event.preventDefault(); void remove(); }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Adicionar à coleção: one of the account's collections; adding an entry that is already there changes nothing. */
export function AddToCollectionDialog({ entry, onClose }: { entry: Pick<LibraryEntry, 'id'>; onClose: () => void }) {
  const id = useId();
  const collections = useCollections();
  const actions = useCollectionActions();
  const [chosen, setChosen] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const list = collections.data ?? [];
  const selected = list.find(collection => String(collection.id) === chosen) ?? list[0];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setPending(true);
    const outcome = await actions.add(selected, entry.id);
    setPending(false);
    if (outcome.ok) onClose();
  }

  let body;
  if (collections.isPending) body = <Skeleton aria-label="Carregando coleções…" className="h-9 w-full motion-reduce:animate-none" />;
  else if (collections.isError) body = (
    <p role="alert" className="text-sm text-muted-foreground">
      Não foi possível carregar suas coleções.{' '}
      <Button type="button" variant="link" className="h-auto p-0" onClick={() => void collections.refetch()}>Tentar de novo</Button>
    </p>
  );
  else if (list.length === 0) body = (
    <p className="text-sm text-muted-foreground">
      Você ainda não tem coleções. <Link to="/entertainment/collections" className="font-medium text-foreground underline underline-offset-4">Criar uma coleção</Link>
    </p>
  );
  else body = (
    <Field>
      <FieldLabel htmlFor={`${id}-collection`}>Coleção</FieldLabel>
      <WorkSelect id={`${id}-collection`} label="Coleção" value={String(selected?.id ?? '')} onChange={setChosen}
        options={list.map(collection => ({ value: String(collection.id), label: collection.name }))} />
    </Field>
  );

  return (
    <ResponsiveDialog open onOpenChange={open => { if (!open) onClose(); }} title="Adicionar à coleção"
      footer={<>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" form={id} disabled={pending || !selected}>Adicionar</Button>
      </>}>
      <form id={id} noValidate onSubmit={event => void submit(event)}>
        <fieldset disabled={pending}>{body}</fieldset>
      </form>
    </ResponsiveDialog>
  );
}
