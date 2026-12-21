import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { PricingService, Pricing } from '../../../shared/services/pricing.service';
import { ProductService, Product } from '../../../shared/services/product.service';

import { ActivatedRoute } from '@angular/router';
import { ToastService } from '../../../shared/services/toast.service';

@Component({
  selector: 'app-pricing-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pricing-list.component.html',
  styleUrls: ['./pricing-list.component.scss']
})
export class PricingListComponent implements OnInit {
  private pricingService = inject(PricingService);
  private productService = inject(ProductService);
  private route = inject(ActivatedRoute);
  private toastService = inject(ToastService);

  pricings: Pricing[] = [];
  displayedPricings: Pricing[] = [];
  products: Product[] = [];
  filterProductId: number | null = null;
  searchTerm: string = '';
  filterType: 'ALL' | 'HEAVY_EQUIPMENT' | 'RIDE' = 'ALL';
  isLoading: boolean = false;
  isRefreshing: boolean = false;

  // Pagination
  pageSize: number = 5;
  pageSizeOptions: number[] = [5, 10, 15, 20];
  currentPage: number = 1;

  showModal = false;
  isSaving = false;
  editingPricing: Pricing = this.initPricing();
  selectedProduct: Product | null = null;

  ngOnInit(): void {
    this.loadData();
  }

  loadData(forceRefresh: boolean = false): void {
    if (!this.pricings || this.pricings.length === 0) {
      this.isLoading = true;
    }
    if (forceRefresh) {
      this.isRefreshing = true;
    }

    forkJoin({
      products: this.productService.getProducts(forceRefresh),
      pricings: this.pricingService.getPricings(forceRefresh)
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.isRefreshing = false;
        if (res.products && res.products.success) {
          this.products = res.products.data || [];
        }
        if (res.pricings && res.pricings.success) {
          this.pricings = res.pricings.data || [];
        }
        this.checkQueryParams();
        this.applyFilter();
      },
      error: () => {
        this.isLoading = false;
        this.isRefreshing = false;
        this.toastService.showError('Failed to load pricing configurations');
      }
    });
  }

  applyFilter(): void {
    let list = [...this.pricings];

    if (this.filterProductId) {
      list = list.filter(pr => pr.productId === this.filterProductId);
    }

    if (this.filterType !== 'ALL') {
      list = list.filter(pr => {
        const pType = this.getProductType(pr.productId);
        if (this.filterType === 'HEAVY_EQUIPMENT') {
          return pType === 'Heavy Equipment';
        }
        return pType === 'Ride';
      });
    }

    if (this.searchTerm.trim()) {
      const q = this.searchTerm.toLowerCase().trim();
      list = list.filter(pr => {
        const prodName = this.getProductName(pr.productId).toLowerCase();
        const prodType = this.getProductType(pr.productId).toLowerCase();
        const model = (pr.pricingModel || '').toLowerCase();
        return prodName.includes(q) || prodType.includes(q) || model.includes(q);
      });
    }

    this.displayedPricings = list;
    this.currentPage = 1;
  }

  // Pagination getters
  get totalRecords(): number {
    return this.displayedPricings.length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.pageSize));
  }

  get paginatedPricings(): Pricing[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.displayedPricings.slice(start, start + this.pageSize);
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

  resetFilters(): void {
    this.searchTerm = '';
    this.filterType = 'ALL';
    this.filterProductId = null;
    this.applyFilter();
  }

  checkQueryParams(): void {
    this.route.queryParams.subscribe(params => {
      const pid = params['productId'];
      if (pid) {
        this.filterProductId = Number(pid);
        this.applyFilter();
      }
    });
  }

  initPricing(): Pricing {
    return {
      productId: 0,
      pricingModel: 'HEAVY_EQUIPMENT',
      chargingMethod: 'HOURLY_DAILY',
      basePrice: 0,
      perKmPrice: 0,
      perMinutePrice: 0,
      perHourPrice: 0,
      dailyRate: 0,
      extraHourRate: 0,
      discount: 0,
      minimumFare: 0,
      minimumHours: 0,
      waitingCharge: 0,
      driverCharge: 0,
      operatorCharge: 0,
      bookingFee: 0,
      cancellationFee: 0,
      surgeMultiplier: 1.0,
      taxPercentage: 5.0,
      active: true
    };
  }

  getProductName(productId: number): string {
    const p = this.products.find(prod => prod.id === productId);
    return p ? p.name : `Product #${productId}`;
  }

  getProductType(productId: number): string {
    const p = this.products.find(prod => prod.id === productId);
    const pType = (p?.productType || '').toUpperCase();
    if (pType === 'HEAVY_EQUIPMENT' || pType === 'JCB' || pType === 'EXCAVATOR' || pType === 'CRANE') return 'Heavy Equipment';
    return 'Ride';
  }

  isJcbType(): boolean {
    if (!this.selectedProduct) return true;
    const type = (this.selectedProduct.productType || '').toUpperCase();
    return ['JCB','HEAVY_EQUIPMENT','EXCAVATOR','CRANE','MACHINERY','EQUIPMENT'].includes(type);
  }

  onProductChange(): void {
    const p = this.products.find(prod => prod.id === Number(this.editingPricing.productId));
    this.selectedProduct = p || null;
    if (this.selectedProduct) {
      this.editingPricing.pricingModel = this.isJcbType() ? 'HEAVY_EQUIPMENT' : 'RIDE';
    }
  }

  openCreateModal(): void {
    this.editingPricing = this.initPricing();
    if (this.products.length > 0) {
      this.editingPricing.productId = this.filterProductId || this.products[0].id!;
      this.onProductChange();
    }
    this.showModal = true;
  }

  openEditModal(pricing: Pricing): void {
    this.editingPricing = { ...pricing };
    this.onProductChange();
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  savePricing(): void {
    if (!this.editingPricing.productId) {
      this.toastService.showError('Please select a product.');
      return;
    }

    this.isSaving = true;
    this.pricingService.savePricing(this.editingPricing).subscribe({
      next: (res) => {
        this.isSaving = false;
        if (res.success) {
          this.toastService.showSuccess('Pricing rule saved successfully.');
          this.closeModal();
          this.loadData(true);
        } else {
          this.toastService.showError(res.message || 'Failed to save pricing rule.');
        }
      },
      error: () => {
        this.isSaving = false;
        this.toastService.showError('An error occurred while saving.');
      }
    });
  }
}
