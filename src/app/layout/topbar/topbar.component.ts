import { Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChangeDetectorRef, DestroyRef, Component, OnInit, Output, EventEmitter, HostListener, ElementRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { NotificationService } from '../../shared/services/notification.service';

export interface TopbarNotification {
  id?: number;
  title: string;
  desc: string;
  time: string;
  unread: boolean;
  deepLink?: string;
  notificationType?: string;
}

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent implements OnInit {
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  private elementRef = inject(ElementRef);

  @Output() toggleSidebar = new EventEmitter<void>();

  // Dropdown States
  showProfileDropdown: boolean = false;
  showNotificationDropdown: boolean = false;

  // Active User Profile Info
  userFullName: string = 'Admin';
  userRole: string = 'ADMIN';
  userEmail: string = 'admin@rentron.com';

  notifications: TopbarNotification[] = [];
  inboxStatus = '';
  private inboxRequest?: Subscription;
  private readonly destroyRef = inject(DestroyRef);
  private readonly view = inject(ChangeDetectorRef);

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!this.elementRef.nativeElement.contains(target)) {
      this.closeAllDropdowns();
    }
  }

  @HostListener('document:keydown.escape')
  onEscapePress(): void {
    this.closeAllDropdowns();
  }

  closeAllDropdowns(): void {
    this.showProfileDropdown = false;
    this.showNotificationDropdown = false;
  }

  ngOnInit() {
    this.userFullName = this.authService.getUserFullName() || 'System Administrator';
    this.userRole = this.authService.getUserRole() || 'ADMIN';
    this.userEmail = typeof window !== 'undefined' ? localStorage.getItem('userEmail') || 'admin@rentron.com' : 'admin@rentron.com';

    this.loadRealNotifications();
  }

  loadRealNotifications(): void {
    this.inboxRequest?.unsubscribe();
    this.notifications = [];
    this.inboxStatus = 'Loading notifications…';
    this.inboxRequest = this.notificationService.getMyNotifications().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (res) => {
        const valid = res?.success && Array.isArray(res.data);
        this.inboxStatus = valid ? '' : 'Unable to load notifications. Please try again.';
        if (valid) {
          const apiNotifications: TopbarNotification[] = res.data.map((item: any) => ({
            id: item.id,
            title: item.title || 'Notification',
            desc: item.message || '',
            time: item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
            unread: !item.isRead,
            deepLink: item.deepLink || this.resolveDeepLink(item.title, item.notificationType),
            notificationType: item.notificationType || 'SYSTEM'
          }));
          this.notifications = apiNotifications;
        }
        this.view.markForCheck();
      }
    });
  }

  get unreadCount(): number {
    return this.notifications.filter(n => n.unread).length;
  }

  toggle() {
    this.toggleSidebar.emit();
  }

  toggleProfileDropdown(event?: Event) {
    if (event) {
      event.stopPropagation();
    }
    this.showProfileDropdown = !this.showProfileDropdown;
    if (this.showProfileDropdown) {
      this.showNotificationDropdown = false;
    }
  }

  toggleNotificationDropdown(event?: Event) {
    if (event) {
      event.stopPropagation();
    }
    this.showNotificationDropdown = !this.showNotificationDropdown;
    if (this.showNotificationDropdown) {
      this.showProfileDropdown = false;
      this.loadRealNotifications();
    }
  }

  onNotificationClick(notif: TopbarNotification): void {
    notif.unread = false;

    if (notif.id) {
      this.notificationService.markAsRead(notif.id).subscribe();
    }

    this.showNotificationDropdown = false;

    // Determine target route and navigate
    const targetPath = notif.deepLink || this.resolveDeepLink(notif.title, notif.notificationType);
    if (targetPath) {
      this.router.navigateByUrl(targetPath);
    }
  }

  markAllAsRead(): void {
    this.notifications.forEach(n => n.unread = false);
    this.notificationService.markAllAsRead().subscribe();
  }

  private resolveDeepLink(title?: string, type?: string): string {
    const text = (title || '' + ' ' + (type || '')).toLowerCase();
    if (text.includes('vehicle') || text.includes('vahan') || text.includes('machinery') || text.includes('chassis') || text.includes('vin')) {
      return '/vehicles';
    }
    if (text.includes('driver') || text.includes('partner') || text.includes('contractor') || text.includes('approval')) {
      return '/partners';
    }
    if (text.includes('booking') || text.includes('order')) {
      return '/bookings';
    }
    if (text.includes('payment') || text.includes('payout')) {
      return '/payments';
    }
    return '/dashboard';
  }

  logout() {
    this.authService.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login'])
    });
  }
}
