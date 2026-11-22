import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface DriverWithdrawal {
  id: number;
  driverId: number;
  userId: number;
  bankAccountId?: number;
  bankAccountDetails?: string;
  driverName?: string;
  driverPhone?: string;
  amount: number;
  status: string; // PENDING, PROCESSED, REJECTED
  referenceNumber: string;
  adminRemarks?: string;
  requestedAt?: string;
  processedAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PayoutService {
  private http = inject(HttpClient);
  private readonly baseUrl = environment.serverApi;

  private cachedPayouts: any = null;

  clearCache(): void {
    this.cachedPayouts = null;
  }

  getPayouts(forceRefresh: boolean = false): Observable<any> {
    if (this.cachedPayouts && !forceRefresh) {
      return of(this.cachedPayouts);
    }
    return this.http.get<any>(`${this.baseUrl}/api/v1/admin/payouts`).pipe(
      tap(res => {
        if (res && res.data) {
          this.cachedPayouts = res;
        }
      })
    );
  }

  processPayout(id: number, adminRemarks?: string): Observable<any> {
    this.clearCache();
    return this.http.put<any>(`${this.baseUrl}/api/v1/admin/payouts/${id}/process`, { adminRemarks });
  }

  rejectPayout(id: number, adminRemarks?: string): Observable<any> {
    this.clearCache();
    return this.http.put<any>(`${this.baseUrl}/api/v1/admin/payouts/${id}/reject`, { adminRemarks });
  }
}