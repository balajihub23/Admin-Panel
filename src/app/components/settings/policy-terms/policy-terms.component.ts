import { Component, OnInit, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PolicyTermService, PolicyTerm } from '../../../shared/services/policy-term.service';
import { ToastService } from '../../../shared/services/toast.service';

@Component({
  selector: 'app-policy-terms',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './policy-terms.component.html',
  styleUrls: ['./policy-terms.component.scss']
})
export class PolicyTermsComponent implements OnInit {
  @ViewChild('visualEditor') visualEditorRef?: ElementRef<HTMLDivElement>;

  policies: PolicyTerm[] = [];
  filteredPolicies: PolicyTerm[] = [];
  isLoading = false;
  isSaving = false;

  // Search & Filters
  searchTerm: string = '';
  filterApp: string = 'ALL';
  filterType: string = 'ALL';

  // Pagination
  currentPage: number = 1;
  pageSize: number = 5;
  pageSizeOptions: number[] = [5, 10, 15, 20];

  // Modal State
  showModal = false;
  isEditing = false;
  currentPolicy: PolicyTerm = {
    targetApp: 'CUSTOMER',
    policyType: 'TERMS',
    title: '',
    content: '',
    version: '1.0',
    active: true
  };

  // Text Editor State
  editorMode: 'visual' | 'code' = 'visual';
  currentAlignment: 'left' | 'center' | 'right' | 'justify' = 'left';

  policyTypes = [
    { value: 'TERMS', label: 'Terms & Conditions' },
    { value: 'PRIVACY', label: 'Privacy Policy' },
    { value: 'REFUND', label: 'Refund Policy' },
    { value: 'CANCELLATION', label: 'Cancellation Policy' },
    { value: 'RENTAL_RULES', label: 'Rental Package Rules' },
    { value: 'OUTSTATION_TERMS', label: 'Outstation Terms & Conditions' },
    { value: 'COMMISSION_POLICY', label: 'Commission & Payout Policy' }
  ];

  constructor(
    private policyService: PolicyTermService,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.loadPolicies();
  }

  loadPolicies(): void {
    this.isLoading = true;
    this.policyService.getAllPolicies().subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.success && res.data) {
          this.policies = res.data;
          this.applyFilters();
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.toastService.showError(err.error?.message || 'Failed to load policy & terms');
      }
    });
  }

  applyFilters(): void {
    const term = (this.searchTerm || '').toLowerCase().trim();
    this.filteredPolicies = this.policies.filter(p => {
      const matchApp = this.filterApp === 'ALL' || p.targetApp === this.filterApp || p.targetApp === 'BOTH';
      const matchType = this.filterType === 'ALL' || p.policyType === this.filterType;
      const matchSearch = !term ||
        (p.title && p.title.toLowerCase().includes(term)) ||
        (p.policyType && p.policyType.toLowerCase().includes(term)) ||
        (p.content && p.content.toLowerCase().includes(term));
      return matchApp && matchType && matchSearch;
    });
    this.currentPage = 1;
  }

  // --- Pagination Helpers ---
  get totalRecords(): number {
    return this.filteredPolicies.length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalRecords / this.pageSize));
  }

  get paginatedPolicies(): PolicyTerm[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredPolicies.slice(start, start + this.pageSize);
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

  getPlainTextPreview(content: string): string {
    if (!content) return '';
    // Strip HTML markup and normalize whitespace for pristine table preview
    const plain = content
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/\s+/g, ' ')
      .trim();
    return plain.length > 95 ? plain.substring(0, 95) + '...' : plain;
  }

  // --- Modal & Text Editor Controls ---
  openCreateModal(): void {
    this.isEditing = false;
    this.currentPolicy = {
      targetApp: 'CUSTOMER',
      policyType: 'TERMS',
      title: '',
      content: '',
      version: '1.0',
      active: true
    };
    this.editorMode = 'visual';
    this.currentAlignment = 'left';
    this.showModal = true;
    setTimeout(() => this.syncEditorContentToView(), 50);
  }

  openEditModal(p: PolicyTerm): void {
    this.isEditing = true;
    this.currentPolicy = { ...p };
    this.editorMode = 'visual';
    this.currentAlignment = 'left';
    this.showModal = true;
    setTimeout(() => this.syncEditorContentToView(), 50);
  }

  closeModal(): void {
    this.showModal = false;
  }

  syncEditorContentToView(): void {
    if (this.visualEditorRef && this.visualEditorRef.nativeElement) {
      this.visualEditorRef.nativeElement.innerHTML = this.currentPolicy.content || '';
    }
  }

  onVisualEditorInput(): void {
    if (this.visualEditorRef && this.visualEditorRef.nativeElement) {
      this.currentPolicy.content = this.visualEditorRef.nativeElement.innerHTML;
    }
  }

  switchEditorMode(mode: 'visual' | 'code'): void {
    if (mode === this.editorMode) return;
    if (mode === 'code') {
      if (this.visualEditorRef && this.visualEditorRef.nativeElement) {
        this.currentPolicy.content = this.visualEditorRef.nativeElement.innerHTML;
      }
    } else {
      setTimeout(() => this.syncEditorContentToView(), 20);
    }
    this.editorMode = mode;
  }

  execCmd(command: string, value: string = ''): void {
    if (typeof document !== 'undefined') {
      document.execCommand(command, false, value);
      if (command.startsWith('justify')) {
        if (command === 'justifyLeft') this.currentAlignment = 'left';
        if (command === 'justifyCenter') this.currentAlignment = 'center';
        if (command === 'justifyRight') this.currentAlignment = 'right';
        if (command === 'justifyFull') this.currentAlignment = 'justify';
      }
      this.onVisualEditorInput();
    }
  }

  formatBlock(tag: string): void {
    if (typeof document !== 'undefined') {
      document.execCommand('formatBlock', false, tag);
      this.onVisualEditorInput();
    }
  }

  insertLink(): void {
    const url = prompt('Enter the link URL:', 'https://');
    if (url) {
      this.execCmd('createLink', url);
    }
  }

  savePolicy(): void {
    // If in visual editor, ensure latest content is grabbed
    if (this.editorMode === 'visual' && this.visualEditorRef?.nativeElement) {
      this.currentPolicy.content = this.visualEditorRef.nativeElement.innerHTML;
    }

    if (!this.currentPolicy.title.trim()) {
      this.toastService.showError('Policy title is required');
      return;
    }
    if (!this.currentPolicy.content.trim()) {
      this.toastService.showError('Policy document content is required');
      return;
    }

    this.isSaving = true;
    if (this.isEditing && this.currentPolicy.id) {
      this.policyService.updatePolicy(this.currentPolicy.id, this.currentPolicy).subscribe({
        next: () => {
          this.isSaving = false;
          this.toastService.showSuccess('Policy updated successfully');
          this.closeModal();
          this.loadPolicies();
        },
        error: (err) => {
          this.isSaving = false;
          this.toastService.showError(err.error?.message || 'Failed to update policy');
        }
      });
    } else {
      this.policyService.createPolicy(this.currentPolicy).subscribe({
        next: () => {
          this.isSaving = false;
          this.toastService.showSuccess('Policy created successfully');
          this.closeModal();
          this.loadPolicies();
        },
        error: (err) => {
          this.isSaving = false;
          this.toastService.showError(err.error?.message || 'Failed to create policy');
        }
      });
    }
  }

  toggleActive(p: PolicyTerm): void {
    if (!p.id) return;
    const newStatus = !p.active;
    this.policyService.updatePolicy(p.id, { active: newStatus }).subscribe({
      next: () => {
        p.active = newStatus;
        this.toastService.showSuccess(`Policy ${newStatus ? 'activated' : 'deactivated'}`);
      },
      error: () => {
        this.toastService.showError('Failed to change policy status');
      }
    });
  }

  deletePolicy(p: PolicyTerm): void {
    if (!p.id || !confirm(`Are you sure you want to delete policy: ${p.title}?`)) return;

    this.policyService.deletePolicy(p.id).subscribe({
      next: () => {
        this.toastService.showSuccess('Policy deleted successfully');
        this.loadPolicies();
      },
      error: () => {
        this.toastService.showError('Failed to delete policy');
      }
    });
  }
}
