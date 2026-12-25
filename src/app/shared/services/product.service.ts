import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError, of } from 'rxjs';
import { shareReplay, catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Product {
  id?: number;
  name: string;
  code: string;
  productType: string; // HEAVY_EQUIPMENT or RIDE
  category?: string;
  description?: string;
  imageUrl?: string;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private http = inject(HttpClient);
  private readonly baseUrl = environment.serverApi;

  private cachedProducts$: Observable<any> | null = null;
  private memoryList: Product[] | null = null;

  getProducts(forceRefresh: boolean = false): Observable<any> {
    if (this.memoryList && !forceRefresh) {
      return of({ success: true, data: [...this.memoryList] });
    }

    if (!this.cachedProducts$ || forceRefresh) {
      this.cachedProducts$ = this.http.get<any>(`${this.baseUrl}/api/v1/products`).pipe(
        tap((res: any) => {
          if (res && res.success && Array.isArray(res.data)) {
            this.memoryList = res.data;
          }
        }),
        shareReplay(1),
        catchError((err) => {
          this.cachedProducts$ = null;
          return throwError(() => err);
        })
      );
    }
    return this.cachedProducts$;
  }

  clearCache(): void {
    this.cachedProducts$ = null;
    this.memoryList = null;
  }

  getProductById(id: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/api/v1/products/${id}`);
  }

  saveProduct(product: Product): Observable<any> {
    this.clearCache();
    const payload = product.imageUrl?.includes('data:image/') ? {...product, imageUrl: undefined} : product;
    return this.http.post<any>(this.baseUrl + '/api/v1/products', payload);
  }

  uploadProductImages(productId: number, files: File[]): Observable<any> {
    this.clearCache();
    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    return this.http.post<any>(`${this.baseUrl}/api/v1/products/${productId}/upload-images`, formData);
  }

  deleteProduct(id: number): Observable<any> {
    this.clearCache();
    return this.http.delete<any>(`${this.baseUrl}/api/v1/products/${id}`);
  }
}