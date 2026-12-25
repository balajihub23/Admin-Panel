import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface VehicleType {
  id?: number;
  name: string;
  code: string;
  description?: string;
  iconUrl?: string;
  displayOrder?: number;
  active?: boolean;
  createdBy?: number;
  updatedBy?: number;
  createdAt?: string;
  updatedAt?: string;
  models?: VehicleModel[];
}

export interface VehicleModel {
  productId?: number | null;
  seatCount?: number | null;
  id?: number;
  vehicleTypeId: number;
  vehicleTypeName?: string;
  name: string;
  code?: string;
  description?: string;
  iconUrl?: string;
  displayOrder?: number;
  active?: boolean;
  createdBy?: number;
  updatedBy?: number;
  createdAt?: string;
  updatedAt?: string;
  subModels?: VehicleSubModel[];
}

export interface VehicleSubModel {
  id?: number;
  vehicleModelId: number;
  vehicleModelName?: string;
  vehicleTypeId?: number;
  vehicleTypeName?: string;
  name: string;
  code?: string;
  description?: string;
  manufacturer?: string;
  machineClass?: string;
  horsePower?: string;
  capacity?: string;
  fuelType?: string;
  iconUrl?: string;
  displayOrder?: number;
  active?: boolean;
  createdBy?: number;
  updatedBy?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

@Injectable({
  providedIn: 'root'
})
export class VehicleMasterService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${environment.serverApi}/api/v1/admin/vehicle-masters`;

  private cachedTypes: ApiResponse<VehicleType[]> | null = null;
  private cachedModels: ApiResponse<VehicleModel[]> | null = null;
  private cachedSubModels: ApiResponse<VehicleSubModel[]> | null = null;

  applyChennaiRates() {
    return this.http.post<{message: string}>(this.baseUrl + '/chennai-rates', {});
  }

  importCatalog() {
    return this.http.post<{message: string}>(this.baseUrl + '/import-catalog', {}).pipe(
      tap(() => this.clearCache())
    );
  }

  clearCache(): void {
    this.cachedTypes = null;
    this.cachedModels = null;
    this.cachedSubModels = null;
  }

  // --- Vehicle Types ---
  getVehicleTypes(active?: boolean, forceRefresh: boolean = false): Observable<ApiResponse<VehicleType[]>> {
    if (this.cachedTypes && !forceRefresh && active === undefined) {
      return of(this.cachedTypes);
    }
    const params: any = {};
    if (active !== undefined) params.active = active;
    return this.http.get<ApiResponse<VehicleType[]>>(`${this.baseUrl}/types`, { params }).pipe(
      tap(res => {
        if (res && res.success && active === undefined) {
          this.cachedTypes = res;
        }
      })
    );
  }

  getVehicleTypeById(id: number): Observable<ApiResponse<VehicleType>> {
    return this.http.get<ApiResponse<VehicleType>>(`${this.baseUrl}/types/${id}`);
  }

  // GET returns both database and API field names, sometimes including two large icons.
  uploadIcon(file: File): Observable<ApiResponse<string>> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ApiResponse<string>>(this.baseUrl + '/icon', form);
  }

  private writeBody(item: VehicleType | VehicleModel | VehicleSubModel) {
    const {name, code, description, displayOrder, active, iconUrl} = item;
    // An omitted icon keeps the stored legacy image. An empty string removes it.
    const common = {name, code, description, displayOrder, active,
      iconUrl: iconUrl?.startsWith('data:') ? undefined : iconUrl};
    if ('vehicleModelId' in item) {
      const {vehicleModelId, manufacturer, machineClass, horsePower, capacity, fuelType} = item;
      return {...common, vehicleModelId, manufacturer, machineClass, horsePower, capacity, fuelType};
    }
    if ('vehicleTypeId' in item) {
      const {vehicleTypeId, productId, seatCount} = item;
      return {...common, vehicleTypeId, productId, seatCount};
    }
    return common;
  }

  createVehicleType(type: VehicleType): Observable<ApiResponse<VehicleType>> {
    this.clearCache();
    return this.http.post<ApiResponse<VehicleType>>(`${this.baseUrl}/types`, this.writeBody(type));
  }

  updateVehicleType(id: number, type: VehicleType): Observable<ApiResponse<VehicleType>> {
    this.clearCache();
    return this.http.put<ApiResponse<VehicleType>>(`${this.baseUrl}/types/${id}`, this.writeBody(type));
  }

  changeVehicleTypeStatus(id: number, active: boolean): Observable<ApiResponse<VehicleType>> {
    this.clearCache();
    return this.http.patch<ApiResponse<VehicleType>>(`${this.baseUrl}/types/${id}/status`, { active });
  }

  deleteVehicleType(id: number): Observable<ApiResponse<void>> {
    this.clearCache();
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/types/${id}`);
  }

  // --- Vehicle Models ---
  getModels(active?: boolean, forceRefresh: boolean = false): Observable<ApiResponse<VehicleModel[]>> {
    if (this.cachedModels && !forceRefresh && active === undefined) {
      return of(this.cachedModels);
    }
    const params: any = {};
    if (active !== undefined) params.active = active;
    return this.http.get<ApiResponse<VehicleModel[]>>(`${this.baseUrl}/models`, { params }).pipe(
      tap(res => {
        if (res && res.success && active === undefined) {
          this.cachedModels = res;
        }
      })
    );
  }

  getModelsByType(typeId: number, active?: boolean): Observable<ApiResponse<VehicleModel[]>> {
    const params: any = {};
    if (active !== undefined) params.active = active;
    return this.http.get<ApiResponse<VehicleModel[]>>(`${this.baseUrl}/types/${typeId}/models`, { params });
  }

  getModelById(id: number): Observable<ApiResponse<VehicleModel>> {
    return this.http.get<ApiResponse<VehicleModel>>(`${this.baseUrl}/models/${id}`);
  }

  createModel(model: VehicleModel): Observable<ApiResponse<VehicleModel>> {
    this.clearCache();
    return this.http.post<ApiResponse<VehicleModel>>(`${this.baseUrl}/models`, this.writeBody(model));
  }

  updateModel(id: number, model: VehicleModel): Observable<ApiResponse<VehicleModel>> {
    this.clearCache();
    return this.http.put<ApiResponse<VehicleModel>>(`${this.baseUrl}/models/${id}`, this.writeBody(model));
  }

  changeModelStatus(id: number, active: boolean): Observable<ApiResponse<VehicleModel>> {
    this.clearCache();
    return this.http.patch<ApiResponse<VehicleModel>>(`${this.baseUrl}/models/${id}/status`, { active });
  }

  deleteModel(id: number): Observable<ApiResponse<void>> {
    this.clearCache();
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/models/${id}`);
  }

  // --- Vehicle Sub-Models ---
  getSubModels(active?: boolean, forceRefresh: boolean = false): Observable<ApiResponse<VehicleSubModel[]>> {
    if (this.cachedSubModels && !forceRefresh && active === undefined) {
      return of(this.cachedSubModels);
    }
    const params: any = {};
    if (active !== undefined) params.active = active;
    return this.http.get<ApiResponse<VehicleSubModel[]>>(`${this.baseUrl}/sub-models`, { params }).pipe(
      tap(res => {
        if (res && res.success && active === undefined) {
          this.cachedSubModels = res;
        }
      })
    );
  }

  getSubModelsByModel(modelId: number, active?: boolean): Observable<ApiResponse<VehicleSubModel[]>> {
    const params: any = {};
    if (active !== undefined) params.active = active;
    return this.http.get<ApiResponse<VehicleSubModel[]>>(`${this.baseUrl}/models/${modelId}/sub-models`, { params });
  }

  getSubModelById(id: number): Observable<ApiResponse<VehicleSubModel>> {
    return this.http.get<ApiResponse<VehicleSubModel>>(`${this.baseUrl}/sub-models/${id}`);
  }

  createSubModel(subModel: VehicleSubModel): Observable<ApiResponse<VehicleSubModel>> {
    this.clearCache();
    return this.http.post<ApiResponse<VehicleSubModel>>(`${this.baseUrl}/sub-models`, this.writeBody(subModel));
  }

  updateSubModel(id: number, subModel: VehicleSubModel): Observable<ApiResponse<VehicleSubModel>> {
    this.clearCache();
    return this.http.put<ApiResponse<VehicleSubModel>>(`${this.baseUrl}/sub-models/${id}`, this.writeBody(subModel));
  }

  changeSubModelStatus(id: number, active: boolean): Observable<ApiResponse<VehicleSubModel>> {
    this.clearCache();
    return this.http.patch<ApiResponse<VehicleSubModel>>(`${this.baseUrl}/sub-models/${id}/status`, { active });
  }

  deleteSubModel(id: number): Observable<ApiResponse<void>> {
    this.clearCache();
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/sub-models/${id}`);
  }
}