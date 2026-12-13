import { Link, useLocation } from 'react-router';
import { SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { usePinnedEntries } from '@/hooks/useEntertainment';
import { entryPath } from '@/lib/entertainment';
import { MediaCover } from './MediaCover';

/** The pinned entries of the Lazer sidebar, most recently pinned first; the group hides while there are none. */
export function SidebarPinnedEntries() {
  const { pathname } = useLocation();
  const { data: pinned = [] } = usePinnedEntries();
  if (pinned.length === 0) return null;

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Fixados</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu aria-label="Itens fixados">
          {pinned.map(entry => {
            const active = pathname === entryPath(entry);
            return (
              <SidebarMenuItem key={entry.id}>
                <SidebarMenuButton asChild isActive={active} className="max-desktop:min-h-10">
                  <Link to={entryPath(entry)} aria-current={active ? 'page' : undefined}>
                    <MediaCover item={entry.item} thumbnail className="w-4 rounded-sm [&_svg]:w-3/4" />
                    <span className="truncate">{entry.item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
