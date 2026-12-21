import { ActivatedRoute as BookingRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BookingService, Booking } from '../../../shared/services/booking.service';
import { ProductService, Product } from '../../../shared/services/product.service';
import { PartnerService } from '../../../shared/services/partner.service';
import { ToastService } from '../../../shared/services/toast.service';
import { BookingSettingService, BookingAssignment } from '../../../shared/services/booking-setting.service';

@Component({
  selector: 'app-booking-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './booking-list.component.html',
  styleUrls: ['./booking-list.component.scss']
})
export class BookingListComponent implements OnInit {
  private bookingService = inject(BookingService);
  private productService = inject(ProductService);
  private partnerService = inject(PartnerService);
  private router = inject(Router);
  private toastService = inject(ToastService);
  private bookingSettingService = inject(BookingSettingService);

  bookings: Booking[] = [];
  products: Product[] = [];
  contractors: any[] = [];
  drivers: any[] = [];

  statusFilter: string = 'ALL';
  searchTerm: string = '';
  currentPage: number = 1;
  pageSize: number = 5;
  pageSizeOptions: number[] = [5, 10, 15, 20];

  selectedBooking: Booking | null = null;
  showDetailModal = false;

  showAssignModal = false;
  assignContractorId: number | null = null;
  assignDriverId: number | null = null;

  showMonitorModal = false;
  assignmentHistory: BookingAssignment[] = [];
  isLoadingHistory = false;

  constructor() {
    inject(BookingRoute).queryParams.pipe(takeUntilDestroyed()).subscribe(params=>{
      if(params['unmatched']) {
        this.statusFilter='NO_DRIVER_AVAILABLE';
        this.searchTerm='';
        this.onFilterChange();
        this.loadData(true);
      }
    });
  }
  ngOnInit(): void {
    if(this.statusFilter==='ALL') this.loadData();
  }

  loadData(forceRefresh: boolean = false): void {
    this.bookingService.getBookings(forceRefresh).subscribe({
      next: (res) => {
        if (res.success) {
          this.bookings = res.data || [];
        }
      },
      error: (err) => console.error('Error loading bookings', err)
    });

    this.productService.getProducts().subscribe({
      next: (res) => { if (res.success) this.products = res.data || []; }
    });

    this.partnerService.getPartners('ALL').subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.contractors = res.data.contractors || [];
          this.drivers = res.data.drivers || [];
        }
      }
    });
  }

  getProductName(productId: number): string {
    const p = this.products.find(prod => prod.id === productId);
    return p ? p.name : `Product #${productId}`;
  }

  filteredBookings(): Booking[] {
    const term = (this.searchTerm || '').toLowerCase().trim();
    return this.bookings.filter(b => {
      if (this.statusFilter !== 'ALL' && b.status !== this.statusFilter) {
        return false;
      }
      if (term) {
        const numMatch = (b.bookingNumber || '').toLowerCase().includes(term) || String(b.id || '').includes(term);
        const prodName = this.getProductName(b.productId).toLowerCase();
        const prodMatch = prodName.includes(term);
        const statusMatch = (b.status || '').toLowerCase().includes(term);
        const payMatch = (b.paymentStatus || '').toLowerCase().includes(term);
        if (!numMatch && !prodMatch && !statusMatch && !payMatch) return false;
      }
      return true;
    });
  }

  // --- Pagination Helpers ---
  get totalRecords(): number {
    return this.filteredBookings().length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.pageSize));
  }

  get paginatedBookings(): Booking[] {
    const list = this.filteredBookings();
    const start = (this.currentPage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  }

  get startRecordIndex(): number {
    if (this.totalRecords === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get endRecordIndex(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalRecords);
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  onPageSizeChange(): void {
    this.currentPage = 1;
  }

  onFilterChange(): void {
    this.currentPage = 1;
  }

  createNewBooking(): void {
    this.router.navigate(['/bookings/new']);
  }

  viewDetails(booking: Booking): void {
    this.selectedBooking = booking;
    this.showDetailModal = true;
  }

  closeDetailModal(): void {
    this.showDetailModal = false;
    this.selectedBooking = null;
  }

  openAssignModal(booking: Booking): void {
    this.selectedBooking = booking;
    this.assignContractorId = booking.contractorId || null;
    this.assignDriverId = booking.driverId || null;
    this.showAssignModal = true;
  }

  closeAssignModal(): void {
    this.showAssignModal = false;
    this.assignContractorId = null;
    this.assignDriverId = null;
  }

  saveAssignment(): void {
    if (!this.selectedBooking || !this.selectedBooking.id) return;
    this.bookingService.assignDriverToBooking(
      this.selectedBooking.id,
      this.assignContractorId,
      this.assignDriverId
    ).subscribe({
      next: (res) => {
        if (res.success) {
          this.toastService.showSuccess('Offer sent. Waiting for the driver to accept.');
          this.closeAssignModal();
          this.loadData(true);
        }
      },
      error: (err) => this.toastService.showError(err.error?.message || 'Assignment failed')
    });
  }

  updateStatus(booking: Booking, newStatus: string): void {
    if (!booking.id) return;
    this.bookingService.updateBookingStatus(booking.id, newStatus).subscribe({
      next: (res) => {
        if (res.success) {
          this.toastService.showSuccess(`✓ Booking status updated to ${newStatus}`);
          this.loadData();
        }
      },
      error: (err) => this.toastService.showError(err.error?.message || 'Status transition invalid')
    });
  }

  openMonitorModal(booking: Booking): void {
    if (!booking.id) return;
    this.selectedBooking = booking;
    this.showMonitorModal = true;
    this.isLoadingHistory = true;
    this.bookingSettingService.getAssignmentAuditHistory(booking.id).subscribe({
      next: (res) => {
        this.isLoadingHistory = false;
        if (res.success) {
          this.assignmentHistory = res.data || [];
        }
      },
      error: (err) => {
        this.isLoadingHistory = false;
        this.toastService.showError('Failed to load assignment audit history');
      }
    });
  }

  closeMonitorModal(): void {
    this.showMonitorModal = false;
    this.assignmentHistory = [];
  }
}
