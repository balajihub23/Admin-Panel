import { BookingService } from '../../shared/services/booking.service';
import { timer, of, exhaustMap, catchError } from 'rxjs';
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
  private alertsSub?:Subscription;
  unmatched:{id:number,reference:string}[]=[];
  review() { this.router.navigate(['/bookings'],{queryParams:{unmatched:Date.now()}}); }

  sidebarCollapsed: boolean = false;
  mobileMenuOpen: boolean = false;

  ngOnInit() {
    if (typeof window !== 'undefined' && !this.authService.isLoggedIn()) {
      this.router.navigate(['/login']);
    }

    if (typeof window !== 'undefined' && this.authService.isLoggedIn()) {
      this.alertsSub = timer(0,15000).pipe(exhaustMap(()=>this.bookings.unmatched().pipe(catchError(()=>of(null)))))
        .subscribe(items=>{if(items) this.unmatched=items;});
    }
    // Close mobile drawer on route navigation
    this.routerSub = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.mobileMenuOpen = false;
      });
  }

  ngOnDestroy() {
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