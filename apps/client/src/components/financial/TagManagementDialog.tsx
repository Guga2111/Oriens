import { useCallback, useState, useEffect } from 'react';
import { Loader2, Pencil, Trash2, Plus, X, Check } from 'lucide-react';
import { apiError } from '@/lib/api-error';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { isAxiosError } from 'axios';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { TagDTO } from '@/types/financial';
import {
  getAllTags,
  getDefaultTags,
  getCustomTags,
  createTag,
  updateTag,
  deleteTag,
} from '@/services/financialService';
import { DEFAULT_TAG_COLOR } from '@/lib/financial-tags';
import { cn } from '@/lib/utils';

interface TagManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: number;
  onTagsChange: () => void;
}

export function TagManagementDialog({
  open,
  onOpenChange,
  userId,
  onTagsChange,
}: TagManagementDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [defaultTags, setDefaultTags] = useState<TagDTO[]>([]);
  const [customTags, setCustomTags] = useState<TagDTO[]>([]);

  const [isCreating, setIsCreating] = useState(false);
  const [editingTag, setEditingTag] = useState<TagDTO | null>(null);
  const [deletingTag, setDeletingTag] = useState<TagDTO | null>(null);

  const [formName, setFormName] = useState('');
  const [formColor, setFormColor] = useState(DEFAULT_TAG_COLOR);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const loadTags = useCallback(async () => {
    setIsLoading(true);
    try {
      const [defaultTagsData, customTagsData] = await Promise.all([
        getDefaultTags(userId),
        getCustomTags(userId),
      ]);
      setDefaultTags(defaultTagsData);
      setCustomTags(customTagsData);
    } catch (error) {
      toast.error('Erro ao carregar tags', {
        description: 'Não foi possível carregar as tags.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => { if (open) void loadTags(); }, [open, loadTags]);

  const validateForm = () => {
    const errors: Record<string, string> = {};

    if (!formName || formName.length < 2) {
      errors.name = 'Nome deve ter pelo menos 2 caracteres';
    } else if (formName.length > 50) {
      errors.name = 'Nome deve ter no máximo 50 caracteres';
    }

    if (!/^#[0-9A-Fa-f]{6}$/.test(formColor)) {
      errors.color = 'Cor deve estar no formato #RRGGBB';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreate = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      await createTag(userId, { name: formName, color: formColor });
      toast.success('Tag criada', {
        description: 'A tag foi criada com sucesso.',
      });
      resetForm();
      await loadTags();
      onTagsChange();
    } catch (error) {
      setFormErrors({ submit: isAxiosError(error) && error.response?.status === 403
        ? 'Você não tem permissão para criar tags. Tente novamente quando o serviço estiver disponível.'
        : 'Não foi possível criar a tag. Tente novamente.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!validateForm() || !editingTag) return;

    setIsLoading(true);
    try {
      await updateTag(userId, editingTag.id!, { name: formName, color: formColor });
      toast.success('Tag atualizada', {
        description: 'A tag foi atualizada com sucesso.',
      });
      resetForm();
      await loadTags();
      onTagsChange();
    } catch (error) {
      setFormErrors({ submit: 'Não foi possível atualizar a tag. Tente novamente.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingTag) return;

    setIsLoading(true);
    try {
      await deleteTag(userId, deletingTag.id!);
      toast.success('Tag excluída', {
        description: 'A tag foi excluída com sucesso.',
      });
      setDeletingTag(null);
      await loadTags();
      onTagsChange();
    } catch (error) {
      toast.error('Erro ao excluir tag', {
        description: apiError(error).message || 'Ocorreu um erro ao excluir a tag.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const startEdit = (tag: TagDTO) => {
    setFormErrors({});
    setEditingTag(tag);
    setFormName(tag.name);
    setFormColor(tag.color);
    setIsCreating(false);
  };

  const startCreate = () => {
    setFormErrors({});
    setIsCreating(true);
    setEditingTag(null);
    setFormName('');
    setFormColor(DEFAULT_TAG_COLOR);
  };

  const resetForm = () => {
    setIsCreating(false);
    setEditingTag(null);
    setFormName('');
    setFormColor(DEFAULT_TAG_COLOR);
    setFormErrors({});
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Gerenciar Tags</DialogTitle>
            <DialogDescription>
              Gerencie suas tags financeiras. Tags padrão não podem ser editadas.
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh] pr-4">
            <div className="flex flex-col gap-6 py-4">
              {/* Tags Padrão */}
              <div>
                <h3 className="text-sm font-medium mb-3">Tags Padrão</h3>
                <div className="flex flex-col gap-2">
                  {defaultTags.map((tag) => (
                    <div
                      key={tag.id}
                      className="flex items-center justify-between p-3 border rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span className="text-sm">{tag.name}</span>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        Padrão
                      </Badge>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Tags padrão não podem ser editadas ou excluídas
                </p>
              </div>

              <Separator />

              {/* Tags Personalizadas */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium">Tags Personalizadas</h3>
                  {!isCreating && !editingTag && (
                    <Button size="sm" onClick={startCreate}>
                      <Plus className="h-4 w-4 mr-2" />
                      Nova Tag
                    </Button>
                  )}
                </div>

                {/* Form de Criar/Editar */}
                {(isCreating || editingTag) && (
                  <div className="flex flex-col p-4 border rounded-lg mb-3 gap-3">
                    <Field data-invalid={Boolean(formErrors.name)}>
                      <FieldLabel htmlFor="tag-name">Nome</FieldLabel>
                      <Input
                        id="tag-name"
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        className={cn(formErrors.name && 'border-destructive')}
                        aria-invalid={Boolean(formErrors.name)}
                        aria-describedby={formErrors.name ? 'tag-name-error' : undefined}
                        placeholder="Nome da tag"
                      />
                      {formErrors.name && (
                        <FieldError id="tag-name-error">{formErrors.name}</FieldError>
                      )}
                    </Field>

                    <Field data-invalid={Boolean(formErrors.color)}>
                      <FieldLabel htmlFor="tag-color">Cor</FieldLabel>
                      <div className="flex gap-2">
                        <Input
                          id="tag-color"
                          type="color"
                          aria-invalid={Boolean(formErrors.color)}
                          aria-describedby={formErrors.color ? "tag-color-error" : undefined}
                          value={formColor}
                          onChange={(e) => setFormColor(e.target.value)}
                          className="w-20 h-10"
                        />
                        <Input
                          value={formColor}
                          onChange={(e) => setFormColor(e.target.value)}
                          className={cn('min-w-0 flex-1', formErrors.color && 'border-destructive')}
                          aria-label="Código da cor"
                          aria-invalid={Boolean(formErrors.color)}
                          aria-describedby={formErrors.color ? 'tag-color-error' : undefined}
                          placeholder="#000000"
                        />
                      </div>
                      {formErrors.color && (
                        <FieldError id="tag-color-error">{formErrors.color}</FieldError>
                      )}
                    </Field>
                    {formErrors.submit && <FieldError>{formErrors.submit}</FieldError>}

                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={editingTag ? handleUpdate : handleCreate}
                        disabled={isLoading}
                      >
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        <Check className="h-4 w-4 mr-2" />
                        {editingTag ? 'Salvar' : 'Criar'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={resetForm} disabled={isLoading}>
                        <X className="h-4 w-4 mr-2" />
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}

                {/* Lista de Tags Personalizadas */}
                <div className="flex flex-col gap-2">
                  {customTags.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Nenhuma tag personalizada criada
                    </p>
                  ) : (
                    customTags.map((tag) => (
                      <div
                        key={tag.id}
                        className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: tag.color }}
                          />
                          <span className="text-sm">{tag.name}</span>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Editar tag ${tag.name}`}
                            onClick={() => startEdit(tag)}
                            disabled={isLoading}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Excluir tag ${tag.name}`}
                            onClick={() => setDeletingTag(tag)}
                            disabled={isLoading}
                          >
                            <Trash2 className="h-4 w-4 text-negative" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingTag} onOpenChange={() => setDeletingTag(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a tag "{deletingTag?.name}"? Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
