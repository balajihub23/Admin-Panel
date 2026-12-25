import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, Subject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Booking {
  id?: number;
  bookingNumber?: string;
  customerId?: number;
  productId: number;
  contractorId?: number;
  driverId?: number;
  pickupAddressId?: number;
  destinationAddressId?: number;
  bookingDate?: string;
  bookingTime?: string;
  distanceKm?: number;
  durationHours?: number;
  baseAmount?: number;
  distanceAmount?: number;
  timeAmount?: number;
  waitingAmount?: number;
  driverAmount?: number;
  operatorAmount?: number;
  bookingFee?: number;
  taxAmount?: number;
  totalAmount?: number;
  status?: string;
  paymentStatus?: string;
  notes?: string;
  createdAt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class BookingService {
  private http = inject(HttpClient);
  private listLoaded = new Subject<Booking[]>();
  readonly listLoaded$ = this.listLoaded.asObservable();

  unmatched() {
    return this.http.get<{id:number,reference:string}[]>(this.baseUrl+'/api/v1/bookings/unmatched');
  }
  private readonly baseUrl = environment.serverApi;

  private cachedBookings: any[] | null = null;

  clearCache(): void {
    this.cachedBookings = null;
  }

  // Cart operations
  getCart(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/api/v1/cart`);
  }

  addToCart(cartItem: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/api/v1/cart`, cartItem);
  }

  removeFromCart(id: number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/api/v1/cart/${id}`);
  }

  clearCart(): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/api/v1/cart`);
  }

  // Booking operations
  getBookings(forceRefresh: boolean = false): Observable<any> {
    if (this.cachedBookings && !forceRefresh) {
      return of({ success: true, data: [...this.cachedBookings] });
    }
    return this.http.get<any>(`${this.baseUrl}/api/v1/bookings`).pipe(
      tap((res: any) => {
        if (res && res.success && Array.isArray(res.data)) {
          this.cachedBookings = res.data;
          this.listLoaded.next(res.data);
        }
      })
    );
  }

  getBookingsByContractorId(contractorId: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/api/v1/bookings/contractor/${contractorId}`);
  }

  getBookingsByDriverId(driverId: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/api/v1/bookings/driver/${driverId}`);
  }

  getBookingById(id: number): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/api/v1/bookings/${id}`);
  }

  confirmBooking(booking: Booking): Observable<any> {
    this.clearCache();
    return this.http.post<any>(`${this.baseUrl}/api/v1/bookings/confirm`, booking);
  }

  assignDriverToBooking(bookingId: number, contractorId?: number | null, driverId?: number | null): Observable<any> {
    this.clearCache();
    let params = '';
    if (contractorId && driverId) {
      params = `?contractorId=${contractorId}&driverId=${driverId}`;
    } else if (contractorId) {
      params = `?contractorId=${contractorId}`;
    } else if (driverId) {
      params = `?driverId=${driverId}`;
    }
    return this.http.post<any>(`${this.baseUrl}/api/v1/bookings/${bookingId}/assign-driver${params}`, {});
  }

  updateBookingStatus(bookingId: number, newStatus: string): Observable<any> {
    this.clearCache();
    return this.http.post<any>(`${this.baseUrl}/api/v1/bookings/${bookingId}/status?newStatus=${newStatus}`, {});
  }
}
