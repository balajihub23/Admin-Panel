import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { BookingService, Booking } from '../../shared/services/booking.service';
import { VehicleService, AdminVehicle } from '../../shared/services/vehicle.service';
import { DriverService, Driver } from '../../shared/services/driver.service';
import { ProductService, Product } from '../../shared/services/product.service';

export interface RevenueDataPoint {
  day: string;
  revenue: string;
  value: number;
  x: number;
  y: number;
}

export interface VehicleTypeCount {
  type: string;
  count: number;
  height: number;
  color: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private bookingService = inject(BookingService);
  private vehicleService = inject(VehicleService);
  private driverService = inject(DriverService);
  private productService = inject(ProductService);

  isLoading = true;

  // Raw fetched data
  allBookings: Booking[] = [];
  allVehicles: AdminVehicle[] = [];
  allDrivers: Driver[] = [];
  allProducts: Product[] = [];

  // Filtered Bookings for the selected date range
  filteredBookings: Booking[] = [];
  recentBookings: Booking[] = [];

  // Date Filter State
  selectedDateFilter: 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM' = 'WEEK';
  customStartDate: string = '';
  customEndDate: string = '';
  dateFilterLabel: string = 'Last 7 Days';

  // KPI Metrics
  totalBookingsCount: number = 0;
  activeDriversCount: number = 0;
  activeVehiclesCount: number = 0;
  totalRevenueAmount: number = 0;
  revenueFormatted: string = '₹0';
  bookingTrendPercent: number = 12.5;

  // Dynamic Chart Data
  hoveredBarIndex: number | null = null;
  hoveredLineIndex: number | null = null;

  revenueChartData: RevenueDataPoint[] = [];
  revenueSvgAreaPath: string = '';
  revenueSvgLinePath: string = '';

  bookingsByVehicleType: VehicleTypeCount[] = [];

  adminName: any;

  ngOnInit() {
    if (typeof window !== 'undefined' && !this.authService.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }

    this.adminName = this.authService.getUserFullName() || 'System Administrator';

    // Default custom date range to current week
    const today = new Date();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(today.getDate() - 6);
    this.customEndDate = today.toISOString().split('T')[0];
    this.customStartDate = sevenDaysAgo.toISOString().split('T')[0];

    this.loadAllDashboardData();
  }

  loadAllDashboardData(): void {
    this.isLoading = true;

    // Load Bookings
    this.bookingService.getBookings().subscribe({
      next: (res) => {
        if (res && res.success && Array.isArray(res.data)) {
          this.allBookings = res.data;
        } else {
          this.allBookings = [];
        }
        this.applyDateFilter();
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.applyDateFilter();
      }
    });

    // Load Vehicles
    this.vehicleService.getVehicles().subscribe({
      next: (vehicles) => {
        this.allVehicles = vehicles || [];
        this.activeVehiclesCount = this.allVehicles.filter(v => v.isActive || (v.status && v.status.toUpperCase() === 'APPROVED')).length;
      }
    });

    // Load Drivers
    this.driverService.getDrivers().subscribe({
      next: (res) => {
        if (res && res.success && Array.isArray(res.data)) {
          this.allDrivers = res.data;
          this.activeDriversCount = this.allDrivers.filter(d => (d.status || '').toUpperCase() === 'ACTIVE').length;
        }
      }
    });

    // Load Products
    this.productService.getProducts().subscribe({
      next: (res) => {
        if (res && res.success && Array.isArray(res.data)) {
          this.allProducts = res.data;
        }
      }
    });
  }

  setDateFilter(filter: 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM'): void {
    this.selectedDateFilter = filter;
    this.applyDateFilter();
  }

  applyDateFilter(): void {
    const now = new Date();
    let startDate: Date | null = null;
    let endDate: Date | null = null;

    if (this.selectedDateFilter === 'TODAY') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      this.dateFilterLabel = 'Today';
    } else if (this.selectedDateFilter === 'YESTERDAY') {
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      startDate = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 0, 0, 0);
      endDate = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 23, 59, 59);
      this.dateFilterLabel = 'Yesterday';
    } else if (this.selectedDateFilter === 'WEEK') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 6);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      this.dateFilterLabel = 'Last 7 Days';
    } else if (this.selectedDateFilter === 'MONTH') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 29);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      this.dateFilterLabel = 'Last 30 Days';
    } else if (this.selectedDateFilter === 'CUSTOM') {
      if (this.customStartDate) {
        startDate = new Date(this.customStartDate + 'T00:00:00');
      }
      if (this.customEndDate) {
        endDate = new Date(this.customEndDate + 'T23:59:59');
      }
      this.dateFilterLabel = `${this.customStartDate || 'Start'} to ${this.customEndDate || 'Now'}`;
    } else {
      this.dateFilterLabel = 'All Time';
    }

    // Filter bookings
    if (this.selectedDateFilter === 'ALL' || (!startDate && !endDate)) {
      this.filteredBookings = [...this.allBookings];
    } else {
      this.filteredBookings = this.allBookings.filter(b => {
        const rawDate = b.bookingDate || b.createdAt;
        if (!rawDate) return true; // keep if no date
        const d = new Date(rawDate);
        if (isNaN(d.getTime())) return true;
        if (startDate && d < startDate) return false;
        if (endDate && d > endDate) return false;
        return true;
      });
    }

    // Recompute KPIs
    this.totalBookingsCount = this.filteredBookings.length;
    this.totalRevenueAmount = this.filteredBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
    this.revenueFormatted = this.formatCurrency(this.totalRevenueAmount);

    // Latest recent bookings in range
    this.recentBookings = [...this.filteredBookings]
      .sort((a, b) => (b.id || 0) - (a.id || 0))
      .slice(0, 6);

    // Build dynamic charts
    this.buildDynamicRevenueChart(startDate, endDate);
    this.buildDynamicCategoryChart();
  }

  private formatCurrency(val: number): string {
    if (val >= 100000) {
      return `₹${(val / 100000).toFixed(1)}L`;
    }
    if (val >= 1000) {
      return `₹${(val / 1000).toFixed(1)}k`;
    }
    return `₹${val.toLocaleString('en-IN')}`;
  }

  // Generate dynamic line chart curve
  private buildDynamicRevenueChart(startDate: Date | null, endDate: Date | null): void {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dataPoints: { day: string; value: number }[] = [];

    // Group filtered bookings by day of week or date
    const dayTotals = new Map<string, number>();

    if (this.selectedDateFilter === 'WEEK' || this.selectedDateFilter === 'TODAY' || this.selectedDateFilter === 'YESTERDAY') {
      const past7 = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayName = days[d.getDay()];
        past7.push(dayName);
        dayTotals.set(dayName, 0);
      }

      this.filteredBookings.forEach(b => {
        const d = b.bookingDate || b.createdAt ? new Date(b.bookingDate || b.createdAt!) : new Date();
        const dayName = days[d.getDay()];
        if (dayTotals.has(dayName)) {
          dayTotals.set(dayName, (dayTotals.get(dayName) || 0) + (b.totalAmount || 0));
        }
      });

      past7.forEach(d => {
        dataPoints.push({ day: d, value: dayTotals.get(d) || 0 });
      });
    } else {
      // Split into 7 intervals
      const dayBuckets = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      dayBuckets.forEach(d => dayTotals.set(d, 0));

      this.filteredBookings.forEach(b => {
        const d = b.bookingDate || b.createdAt ? new Date(b.bookingDate || b.createdAt!) : new Date();
        const dayName = days[d.getDay()];
        if (dayTotals.has(dayName)) {
          dayTotals.set(dayName, (dayTotals.get(dayName) || 0) + (b.totalAmount || 0));
        }
      });

      dayBuckets.forEach(d => {
        dataPoints.push({ day: d, value: dayTotals.get(d) || 0 });
      });
    }

    // Default minimum values if there are zero bookings so the graph still looks clean
    const maxValue = Math.max(...dataPoints.map(p => p.value), 5000);
    const startX = 50;
    const endX = 650;
    const stepX = (endX - startX) / (dataPoints.length - 1);
    const chartHeight = 150;
    const chartBottomY = 190;
    const chartTopY = 40;

    this.revenueChartData = dataPoints.map((dp, i) => {
      const x = Math.round(startX + i * stepX);
      const ratio = dp.value / maxValue;
      const y = Math.round(chartBottomY - ratio * chartHeight);
      return {
        day: dp.day,
        value: dp.value,
        revenue: this.formatCurrency(dp.value),
        x,
        y: Math.max(chartTopY, Math.min(chartBottomY, y))
      };
    });

    // Build SVG paths
    if (this.revenueChartData.length > 0) {
      let linePath = `M ${this.revenueChartData[0].x},${this.revenueChartData[0].y}`;
      for (let i = 0; i < this.revenueChartData.length - 1; i++) {
        const p0 = this.revenueChartData[i];
        const p1 = this.revenueChartData[i + 1];
        const cx1 = Math.round(p0.x + (p1.x - p0.x) / 2);
        const cy1 = p0.y;
        const cx2 = Math.round(p0.x + (p1.x - p0.x) / 2);
        const cy2 = p1.y;
        linePath += ` C ${cx1},${cy1} ${cx2},${cy2} ${p1.x},${p1.y}`;
      }

      this.revenueSvgLinePath = linePath;
      const last = this.revenueChartData[this.revenueChartData.length - 1];
      const first = this.revenueChartData[0];
      this.revenueSvgAreaPath = `${linePath} L ${last.x},${chartBottomY} L ${first.x},${chartBottomY} Z`;
    }
  }

  // Generate dynamic vehicle type bar distribution
  private buildDynamicCategoryChart(): void {
    const typeCountMap = new Map<string, number>();
    typeCountMap.set('JCB', 0);
    typeCountMap.set('Excavator', 0);
    typeCountMap.set('Crane', 0);
    typeCountMap.set('Tipper', 0);
    typeCountMap.set('Loader', 0);

    // Count from actual bookings
    this.filteredBookings.forEach(b => {
      const p = this.allProducts.find(prod => prod.id === b.productId);
      const name = (p?.name || p?.category || 'JCB').toLowerCase();

      if (name.includes('excavator')) {
        typeCountMap.set('Excavator', (typeCountMap.get('Excavator') || 0) + 1);
      } else if (name.includes('crane')) {
        typeCountMap.set('Crane', (typeCountMap.get('Crane') || 0) + 1);
      } else if (name.includes('tipper') || name.includes('truck')) {
        typeCountMap.set('Tipper', (typeCountMap.get('Tipper') || 0) + 1);
      } else if (name.includes('loader')) {
        typeCountMap.set('Loader', (typeCountMap.get('Loader') || 0) + 1);
      } else {
        typeCountMap.set('JCB', (typeCountMap.get('JCB') || 0) + 1);
      }
    });

    const maxCount = Math.max(...Array.from(typeCountMap.values()), 5);
    const maxBarHeight = 140;

    const colors = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899'];
    let idx = 0;

    this.bookingsByVehicleType = Array.from(typeCountMap.entries()).map(([type, count]) => {
      const height = Math.max(12, Math.round((count / maxCount) * maxBarHeight));
      const color = colors[idx++ % colors.length];
      return { type, count, height, color };
    });
  }

  getProductName(productId?: number): string {
    if (!productId) return 'Fleet Rental';
    const prod = this.allProducts.find(p => p.id === productId);
    return prod ? prod.name : `Product #${productId}`;
  }
}