import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { WorkFeedback } from "@/components/common/WorkFeedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Bell, Loader2, CheckCheck, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useReturnFocus } from "@/hooks/useReturnFocus";
import { apiError } from "@/lib/api-error";
import apiClient from "@/services/api";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface Notification {
  id: number;
  message: string;
  read: boolean;
  linkTo?: string;
  createdAt: string;
}

export function NotificationBell() {
  const { userId } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]); 
  const [isLoading, setIsLoading] = useState(true);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useReturnFocus(isClearDialogOpen, bellRef);

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const response = await apiClient.get(`/notifications/user/${userId}/last-notifications`);
      setNotifications(response.data);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAsRead = async (notificationId: number) => {
    setNotifications(prev => 
      prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
    );
    try {
      await apiClient.post(`/notifications/${notificationId}/read`);
    } catch {
      toast.error("Não foi possível marcar a notificação como lida.");
      setNotifications(prev => 
        prev.map(n => n.id === notificationId ? { ...n, read: false } : n)
      );
    }
  };

const handleMarkAllAsRead = async () => {
    if (!userId) return;

    const originalNotifications = [...notifications]; 
    setIsMarkingAll(true);

    setNotifications(prev => prev.map(n => ({ ...n, read: true })));

    try {
      const response = await apiClient.patch(`/notifications/user/${userId}/read-all`);
      const { updatedCount } = response.data;
      
      if (updatedCount > 0) {
        toast.success(`${updatedCount} notificações marcadas como lidas.`);
      } else {
        toast.info("Nenhuma notificação nova para marcar.");
      }
      fetchNotifications();
    } catch {
      toast.error("Ocorreu um erro. Tente novamente.");
      setNotifications(originalNotifications); 
    } finally {
      setIsMarkingAll(false);
    }
  }

  const handleClearAll = async () => {
    try {
      await apiClient.delete(`/notifications/user/${userId}`);
    } catch (error) {
      toast.error(apiError(error).message ?? "Não foi possível remover as notificações. Tente novamente.");
      return false;
    }
    setNotifications([]);
    setLoadFailed(false);
    toast.success("Notificações removidas.");
    return true;
  };

  const hasUnread = notifications.some(n => !n.read);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={bellRef} variant="ghost" size="icon" className="relative size-7 shrink-0 max-desktop:size-10" aria-label={hasUnread ? "Notificações não lidas" : "Notificações"}>
            <Bell className="h-5 w-5" />
            {hasUnread && (
              <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-primary" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-80" align="end">
          <DropdownMenuLabel>Notificações</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {isLoading ? (
            <div className="flex justify-center p-4">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : notifications.length > 0 ? (
            notifications.map(notification => (
              <DropdownMenuItem 
                key={notification.id} 
                className="flex flex-col items-start gap-1 whitespace-normal"
                onClick={() => handleMarkAsRead(notification.id)}
              >
                <div className="flex items-center w-full">
                  {!notification.read && <span className="h-2 w-2 rounded-full bg-primary mr-3" />}
                  <p className={cn("text-sm", !notification.read && "font-semibold")}>
                    {notification.message}
                  </p>
                </div>
                <p className={cn("text-xs text-muted-foreground", !notification.read && "pl-5")}>
                  {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true, locale: ptBR })}
                </p>
              </DropdownMenuItem>
            ))
          ) : loadFailed ? (
            <WorkFeedback error message="Não foi possível carregar as notificações." />
          ) : (
            <p className="p-4 text-sm text-muted-foreground text-center">Nenhuma notificação nova.</p>
          )}

           {notifications.length > 0 && !isLoading && (
            <>
              <DropdownMenuSeparator />
              <div className="p-2 flex flex-col gap-2">
                <Button 
                  className="w-full" 
                  size="sm"
                  onClick={handleMarkAllAsRead}
                  disabled={!hasUnread || isMarkingAll}
                >
                  {isMarkingAll ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCheck className="mr-2 h-4 w-4" />
                  )}
                  Marcar todas como lidas
                </Button>
                {/* A menu item, not a Button: the arrow keys of the menu only reach items. */}
                <DropdownMenuItem
                  className={cn(
                    buttonVariants({ variant: "destructive", size: "sm" }),
                    "w-full focus:bg-destructive/90 focus:text-destructive-foreground [&>svg]:mr-2",
                  )}
                  onSelect={() => setIsClearDialogOpen(true)}
                  disabled={isMarkingAll}
                >
                  <Trash2 aria-hidden />
                  Limpar todas
                </DropdownMenuItem>
              </div>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={isClearDialogOpen}
        onOpenChange={setIsClearDialogOpen}
        title="Limpar notificações?"
        objectName="todas as notificações"
        confirmLabel="Limpar todas"
        description="Todas as suas notificações serão removidas. Esta ação não pode ser desfeita."
        onConfirm={handleClearAll}
        onCloseAutoFocus={returnFocus}
      />
    </>
  );
}
