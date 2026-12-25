import { BookingService } from '../../shared/services/booking.service';
import { EMPTY, Subject, debounceTime, switchMap, catchError } from 'rxjs';
import { Client } from '@stomp/stompjs';
import { environment } from '../../../environments/environment';
import { Component, OnInit, OnDestroy, inject, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, NavigationEnd } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopbarComponent } from '../topbar/topbar.component';
import { AuthService } from '../../shared/services/auth.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, SidebarComponent, TopbarComponent],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss'
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private router = inject(Router);
  private routerSub?: Subscription;
  private bookings = inject(BookingService);
  private alertsSub?: Subscription;
  private alertClient?: Client;
  private refreshAlerts = new Subject<void>();
  unmatched:{id:number,reference:string}[]=[];
  review() { this.router.navigate(['/bookings'],{queryParams:{unmatched:Date.now()}}); }

  sidebarCollapsed: boolean = false;
  mobileMenuOpen: boolean = false;

  ngOnInit() {
    if (typeof window !== 'undefined' && !this.authService.isLoggedIn()) {
      this.router.navigate(['/login']);
    }

    if (typeof window !== 'undefined' && this.authService.isLoggedIn() && this.authService.getUserRole() === 'ADMIN') {
      this.watchUnmatchedBookings();
    }
    // Close mobile drawer on route navigation
    this.routerSub = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.mobileMenuOpen = false;
      });
  }

  private watchUnmatchedBookings(): void {
    this.alertsSub = this.refreshAlerts.pipe(
      debounceTime(150),
      switchMap(() => this.bookings.unmatched().pipe(catchError(() => EMPTY)))
    ).subscribe(items => this.unmatched = items);
    this.refreshAlerts.next();

    // A full booking list already includes the unmatched records.
    this.alertsSub.add(this.bookings.listLoaded$.subscribe(rows => {
      this.unmatched = rows.filter(row => row.id != null && row.status === 'NO_DRIVER_AVAILABLE')
        .map(row => ({id: row.id!, reference: row.bookingNumber || String(row.id)}));
    }));

    let connectedOnce = false;
    const client = new Client({
      brokerURL: environment.serverApi.replace(/^http/, 'ws') + '/ws-rentron/websocket',
      reconnectDelay: 15000,
      connectionTimeout: 10000,
      beforeConnect: () => {
        const token = this.authService.getAccessToken();
        if (!token) { void client.deactivate(); return; }
        client.connectHeaders = {Authorization: 'Bearer ' + token};
      },
      onConnect: () => {
        client.subscribe('/topic/admin/booking-alerts', () => this.refreshAlerts.next());
        // Recover alerts missed during a dropped connection.
        if (connectedOnce) this.refreshAlerts.next();
        connectedOnce = true;
      }
    });
    this.alertClient = client;
    client.activate();
  }

  ngOnDestroy() {
    void this.alertClient?.deactivate();
    this.routerSub?.unsubscribe();
    this.alertsSub?.unsubscribe();
  }

  toggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 991) {
      this.mobileMenuOpen = !this.mobileMenuOpen;
    } else {
      this.sidebarCollapsed = !this.sidebarCollapsed;
    }
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }

  @HostListener('window:resize')
  onResize(): void {
    if (typeof window !== 'undefined' && window.innerWidth > 991 && this.mobileMenuOpen) {
      this.mobileMenuOpen = false;
    }
  }
}