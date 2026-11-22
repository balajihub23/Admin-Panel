import { Component, Input, Output, EventEmitter, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MenuService } from '../../shared/services/menu.service';

interface SidebarItem {
  name: string;
  code: string;
  icon: string;
  route: string;
  subMenus?: SidebarItem[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss'
})
export class SidebarComponent implements OnInit {
  private menuService = inject(MenuService);

  @Input() collapsed: boolean = false;
  @Input() mobileOpen: boolean = false;
  @Output() closeMobile = new EventEmitter<void>();

  sidebarItems: SidebarItem[] = [];


  ngOnInit() {
    if (typeof window !== 'undefined') {
      // Synchronously load cached menus instantly to prevent rendering delay/flicker
      this.loadCachedMenus();

      // Revalidate fresh menus in the background from the server
      this.menuService.getAccessibleMenus().subscribe({
        next: (res: any) => {
          if (res.success && res.data) {
            localStorage.setItem('userMenus', JSON.stringify(res.data));
            this.buildSidebar(res.data);
          }
        },
        error: () => {
          // Keep showing cached menus if revalidation fails
        }
      });
    }
  }

  private loadCachedMenus() {
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('userMenus');
      if (cached) {
        try {
          this.buildSidebar(JSON.parse(cached));
        } catch (e) {
          console.error('Error loading cached menus:', e);
        }
      }
    }
  }

  expandedItems = new Set<string>();

  toggleItem(code: string): void {
    if (this.expandedItems.has(code)) {
      this.expandedItems.delete(code);
    } else {
      this.expandedItems.add(code);
    }
  }

  onNavClick(): void {
    this.closeMobile.emit();
  }

  isExpanded(code: string): boolean {
    return this.expandedItems.has(code);
  }

  private buildSidebar(menusList: any[]) {
    if (!menusList || !Array.isArray(menusList) || menusList.length === 0) {
      this.sidebarItems = [];
      return;
    }

    // Check if menusList is flat (items have parentMenuId / parent_menu_id) or hierarchical
    const hasParentIds = menusList.some((m: any) => (m.parentMenuId != null || m.parent_menu_id != null));
    const hasNestedSubMenus = menusList.some((m: any) => (m.subMenus?.length > 0 || m.sub_menus?.length > 0));

    if (hasParentIds && !hasNestedSubMenus) {
      // Assemble hierarchy dynamically from flat database list
      const roots: any[] = [];
      const childrenMap = new Map<number | string, any[]>();

      for (const item of menusList) {
        const parentId = item.parentMenuId ?? item.parent_menu_id;
        if (parentId == null) {
          roots.push(item);
        } else {
          if (!childrenMap.has(parentId)) {
            childrenMap.set(parentId, []);
          }
          childrenMap.get(parentId)!.push(item);
        }
      }

      this.sidebarItems = roots
        .sort((a, b) => (a.displayOrder ?? a.display_order ?? 0) - (b.displayOrder ?? b.display_order ?? 0))
        .map(root => {
          const mapped = this.mapMenuToSidebarItem(root);
          const rawChildren = childrenMap.get(root.id) || [];
          if (rawChildren.length > 0) {
            mapped.subMenus = rawChildren
              .sort((a, b) => (a.displayOrder ?? a.display_order ?? 0) - (b.displayOrder ?? b.display_order ?? 0))
              .map(child => this.mapMenuToSidebarItem(child));
          }
          return mapped;
        });
    } else {
      // Hierarchical list or flat without parent ids
      this.sidebarItems = menusList
        .slice()
        .sort((a, b) => (a.displayOrder ?? a.display_order ?? 0) - (b.displayOrder ?? b.display_order ?? 0))
        .map((menu: any) => this.mapMenuToSidebarItem(menu));
    }

    // Auto-expand any active section matching current route
    if (typeof window !== 'undefined') {
      const currentPath = window.location.pathname;
      this.sidebarItems.forEach(item => {
        if (item.subMenus && item.subMenus.some(sub => currentPath.startsWith(sub.route))) {
          this.expandedItems.add(item.code);
        }
      });
    }
  }

  private mapMenuToSidebarItem(menu: any): SidebarItem {
    const rawSubMenus = menu.subMenus || menu.sub_menus || [];
    return {
      name: menu.menuName || menu.menu_name || menu.name || '',
      code: menu.menuCode || menu.menu_code || menu.code || '',
      icon: this.mapIconCode(menu.icon || menu.menuCode || menu.menu_code || ''),
      route: menu.routePath || menu.route_path || menu.route || '',
      subMenus: Array.isArray(rawSubMenus) && rawSubMenus.length > 0
        ? rawSubMenus
            .slice()
            .sort((a: any, b: any) => (a.displayOrder ?? a.display_order ?? 0) - (b.displayOrder ?? b.display_order ?? 0))
            .map((sub: any) => this.mapMenuToSidebarItem(sub))
        : undefined
    };
  }

  private mapIconCode(icon: string): string {
    const code = (icon || '').toLowerCase();
    if (code.includes('dash') || code.includes('home')) return 'dashboard';
    if (code.includes('partner') || code.includes('people') || code.includes('cust') || code.includes('contract')) return 'customers';
    if (code.includes('driver')) return 'drivers';
    if (code.includes('product') || code.includes('box')) return 'products';
    if (code.includes('truck') || code.includes('veh') || code.includes('car')) return 'vehicles';
    if (code.includes('calendar') || code.includes('book')) return 'bookings';
    if (code.includes('pricing') || code.includes('engine') || code.includes('tag')) return 'pricing';
    if (code.includes('money') || code.includes('pay')) return 'payments';
    if (code.includes('policy') || code.includes('secur') || code.includes('term') || code.includes('shield')) return 'policy';
    if (code.includes('chat') || code.includes('supp') || code.includes('help')) return 'support';
    if (code.includes('analytics') || code.includes('chart') || code.includes('report')) return 'analytics';
    if (code.includes('marketing') || code.includes('campaign')) return 'marketing';
    if (code.includes('settings') || code.includes('set') || code.includes('gear')) return 'settings';
    return 'default';
  }
}


