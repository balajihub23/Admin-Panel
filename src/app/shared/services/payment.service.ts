import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private http = inject(HttpClient);
  private readonly baseUrl = environment.serverApi;

  private cachedTransactions: any = null;

  clearCache(): void {
    this.cachedTransactions = null;
  }

  getAdminTransactions(forceRefresh: boolean = false): Observable<any> {
    if (this.cachedTransactions && !forceRefresh) {
      return of(this.cachedTransactions);
    }
    return this.http.get<any>(`${this.baseUrl}/api/v1/payments/admin/transactions`).pipe(
      tap(res => {
        if (res && res.data) {
          this.cachedTransactions = res;
        }
      })
    );
  }

  updatePaymentStatus(bookingId: number, status: string): Observable<any> {
    this.clearCache();
    return this.http.put<any>(`${this.baseUrl}/api/v1/payments/admin/transactions/${bookingId}/status?status=${status}`, {});
  }
}