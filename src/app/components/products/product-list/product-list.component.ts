import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductService, Product } from '../../../shared/services/product.service';
import { PricingService, Pricing } from '../../../shared/services/pricing.service';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../shared/services/toast.service';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './product-list.component.html',
  styleUrls: ['./product-list.component.scss']
})
export class ProductListComponent implements OnInit {
  private productService = inject(ProductService);
  private pricingService = inject(PricingService);
  private toastService = inject(ToastService);

  products: Product[] = [];
  filteredProducts: Product[] = [];
  isLoading = false;

  // Filter & Search state
  searchTerm: string = '';
  filterType: string = 'ALL'; // ALL, HEAVY_EQUIPMENT, RIDE
  filterStatus: string = 'ALL'; // ALL, ACTIVE, INACTIVE

  // Pagination state
  currentPage: number = 1;
  pageSize: number = 5;
  pageSizeOptions: number[] = [5, 10, 15, 20];

  // Modals state
  showModal = false;
  editingProduct: Product = this.initProduct();
  productImages: string[] = [];
  selectedRawFiles: File[] = [];

  // Inline Pricing Configuration Popup Modal
  showPricingModal = false;
  selectedProductForPricing: Product | null = null;
  editingPricing: Pricing = this.initPricing();

  isSaving = false;
  isSavingPricing = false;

  // Broken image tracker
  private failedImages = new Set<string>();

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(forceRefresh: boolean = false): void {
    this.isLoading = true;
    this.productService.getProducts(forceRefresh).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.success) {
          this.products = res.data || [];
          this.applyFilters();
        }
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Error loading products', err);
      }
    });
  }

  applyFilters(): void {
    const term = (this.searchTerm || '').toLowerCase().trim();

    this.filteredProducts = this.products.filter(p => {
      // Type filter
      if (this.filterType !== 'ALL') {
        const type = (p.productType || '').toUpperCase();
        if (this.filterType === 'HEAVY_EQUIPMENT' && !['HEAVY_EQUIPMENT', 'JCB', 'EXCAVATOR', 'CRANE'].includes(type)) {
          return false;
        }
        if (this.filterType === 'RIDE' && type !== 'RIDE') {
          return false;
        }
      }

      // Status filter
      if (this.filterStatus === 'ACTIVE' && !p.active) return false;
      if (this.filterStatus === 'INACTIVE' && p.active) return false;

      // Search term (name, code, category, description)
      if (term) {
        const nameMatch = (p.name || '').toLowerCase().includes(term);
        const codeMatch = (p.code || '').toLowerCase().includes(term);
        const catMatch = (p.category || '').toLowerCase().includes(term);
        const descMatch = (p.description || '').toLowerCase().includes(term);
        if (!nameMatch && !codeMatch && !catMatch && !descMatch) return false;
      }

      return true;
    });

    this.currentPage = 1;
  }

  // --- Pagination helpers ---
  get totalRecords(): number {
    return this.filteredProducts.length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.pageSize));
  }

  get paginatedProducts(): Product[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredProducts.slice(start, start + this.pageSize);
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

  initProduct(): Product {
    return {
      name: '',
      code: '',
      productType: 'HEAVY_EQUIPMENT',
      category: 'HEAVY_EQUIPMENT',
      description: '',
      imageUrl: '',
      active: true
    };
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

  // --- Image URL and Error Handling ---
  getImageUrl(url?: string): string {
    if (!url) return '';
    if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return `${environment.serverApi}${url}`;
  }

  getPrimaryImage(p: Product): string | null {
    if (!p.imageUrl) return null;
    const key = `prod_${p.id}_${p.imageUrl}`;
    if (this.failedImages.has(key)) return null;

    try {
      const trimmed = p.imageUrl.trim();
      let first = '';
      if (trimmed.startsWith('[')) {
        const arr = JSON.parse(trimmed);
        first = arr.length > 0 ? arr[0] : '';
      } else if (trimmed.includes(',') && !trimmed.startsWith('data:')) {
        first = trimmed.split(',')[0].trim();
      } else {
        first = trimmed;
      }
      return first ? this.getImageUrl(first) : null;
    } catch {
      return this.getImageUrl(p.imageUrl);
    }
  }

  handleImageError(p: Product): void {
    if (p.imageUrl) {
      this.failedImages.add(`prod_${p.id}_${p.imageUrl}`);
    }
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    this.selectedRawFiles.push(...files);

    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.productImages.push(e.target.result);
      };
      reader.readAsDataURL(file);
    });
  }

  removeImage(index: number): void {
    this.productImages.splice(index, 1);
    if (index < this.selectedRawFiles.length) {
      this.selectedRawFiles.splice(index, 1);
    }
    this.editingProduct.imageUrl = JSON.stringify(this.productImages);
  }

  // --- Product Modal Controls ---
  openCreateModal(): void {
    this.editingProduct = this.initProduct();
    this.productImages = [];
    this.selectedRawFiles = [];
    this.showModal = true;
  }

  openEditModal(product: Product): void {
    this.editingProduct = { ...product };
    this.productImages = [];
    this.selectedRawFiles = [];

    if (product.imageUrl) {
      try {
        const trimmed = product.imageUrl.trim();
        if (trimmed.startsWith('[')) {
          this.productImages = JSON.parse(trimmed).map((img: string) => this.getImageUrl(img));
        } else if (trimmed.includes(',') && !trimmed.startsWith('data:')) {
          this.productImages = trimmed.split(',').map(s => this.getImageUrl(s.trim()));
        } else {
          this.productImages = [this.getImageUrl(trimmed)];
        }
      } catch {
        this.productImages = [this.getImageUrl(product.imageUrl)];
      }
    }
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
  }

  showToast(message: string, type: 'success' | 'error' = 'success'): void {
    this.toastService.show(message, type);
  }

  saveProduct(): void {
    if (!this.editingProduct.name || !this.editingProduct.code) {
      this.showToast('Product name and code are required.', 'error');
      return;
    }

    this.isSaving = true;

    this.productService.saveProduct(this.editingProduct).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          const savedProduct = res.data;
          if (this.selectedRawFiles.length > 0) {
            this.productService.uploadProductImages(savedProduct.id, this.selectedRawFiles).subscribe({
              next: () => {
                this.isSaving = false;
                this.showToast('✓ Product and images saved successfully!', 'success');
                this.closeModal();
                this.loadProducts(true);
              },
              error: (err) => {
                this.isSaving = false;
                this.showToast('Product saved, but image upload failed: ' + (err.error?.message || err.message), 'error');
                this.closeModal();
                this.loadProducts(true);
              }
            });
          } else {
            this.isSaving = false;
            this.showToast('✓ Product saved successfully!', 'success');
            this.closeModal();
            this.loadProducts(true);
          }
        } else {
          this.isSaving = false;
          this.showToast(res.message || 'Failed to save product.', 'error');
        }
      },
      error: (err) => {
        this.isSaving = false;
        this.showToast(err.error?.message || 'Failed to save product.', 'error');
      }
    });
  }

  deleteProduct(id: number): void {
    if (confirm('Are you sure you want to delete this product?')) {
      this.productService.deleteProduct(id).subscribe({
        next: () => {
          this.showToast('✓ Product deleted successfully.', 'success');
          this.loadProducts(true);
        },
        error: (err) => this.showToast('Delete failed: ' + err.message, 'error')
      });
    }
  }

  // --- Inline Pricing Popup Controls ---
  openConfigurePricingModal(product: Product): void {
    this.selectedProductForPricing = product;
    this.editingPricing = this.initPricing();
    this.editingPricing.productId = product.id!;
    this.editingPricing.pricingModel = (product.productType === 'HEAVY_EQUIPMENT' || product.productType === 'JCB') ? 'HEAVY_EQUIPMENT' : 'RIDE';

    this.pricingService.getPricingByProductId(product.id!).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.editingPricing = { ...res.data };
        }
        this.showPricingModal = true;
      },
      error: () => {
        this.showPricingModal = true;
      }
    });
  }

  closePricingModal(): void {
    this.showPricingModal = false;
    this.selectedProductForPricing = null;
  }

  isJcbTypePricing(): boolean {
    if (!this.selectedProductForPricing) return true;
    const type = (this.selectedProductForPricing.productType || '').toUpperCase();
    return type === 'JCB' || type === 'HEAVY_EQUIPMENT' || type === 'EXCAVATOR' || type === 'CRANE';
  }

  savePricingRule(): void {
    if (!this.editingPricing.productId) return;
    this.isSavingPricing = true;
    this.pricingService.savePricing(this.editingPricing).subscribe({
      next: (res) => {
        this.isSavingPricing = false;
        if (res.success) {
          this.showToast('✓ Pricing configuration saved successfully!', 'success');
          this.closePricingModal();
          this.loadProducts(true);
        } else {
          this.showToast(res.message || 'Failed to save pricing configuration', 'error');
        }
      },
      error: (err) => {
        this.isSavingPricing = false;
        this.showToast(err.error?.message || 'Failed to save pricing configuration', 'error');
      }
    });
  }
}