import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BookingSettingService, BookingSetting } from '../../../shared/services/booking-setting.service';
import { ToastService } from '../../../shared/services/toast.service';

@Component({
  selector: 'app-booking-setting',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './booking-setting.component.html',
  styleUrls: ['./booking-setting.component.scss']
})
export class BookingSettingComponent implements OnInit {
  settings: BookingSetting = {
    currency: 'INR',
    assignmentType: 'AUTO',
    initialRadiusKm: 5.0,
    radiusIncrementKm: 5.0,
    maxRadiusKm: 20.0,
    assignmentTimeoutSeconds: 30,
    maxLocationAgeSeconds: 300,
    notifyAdminWhenUnassigned: true,
    supportPhone: '8668166151',
    supportEmail: 'support@rentron.in',
    fast2smsRoute: 'dlt',
    otpDigit: 6
  };

  isLoading = false;
  isSaving = false;
  testPhone = '';
  isSendingTestSms = false;

  constructor(
    private bookingSettingService: BookingSettingService,
    private toastService: ToastService
  ) { }

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    this.isLoading = true;
    this.bookingSettingService.getSettings().subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.success && res.data) {
          this.settings = res.data;
          // Normalize fast2smsRoute so it always matches select options
          if (this.settings.fast2smsRoute) {
            this.settings.fast2smsRoute = this.settings.fast2smsRoute.toLowerCase().trim();
          } else {
            this.settings.fast2smsRoute = 'dlt';
          }
          if (!this.settings.otpDigit) {
            this.settings.otpDigit = 6;
          }
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.toastService.showError(err.error?.message || 'Failed to load booking settings');
      }
    });
  }

  sendTestSms(): void {
    if (!this.testPhone || this.testPhone.trim().length < 10) {
      this.toastService.showError('Please enter a valid 10-digit mobile number for test SMS');
      return;
    }
    this.isSendingTestSms = true;
    this.bookingSettingService.testSms(this.testPhone.trim()).subscribe({
      next: (res) => {
        this.isSendingTestSms = false;
        if (res.success) {
          this.toastService.showSuccess(res.message || 'Test SMS dispatched successfully via Fast2SMS');
        } else {
          this.toastService.showError(res.message || 'Failed to dispatch test SMS');
        }
      },
      error: (err) => {
        this.isSendingTestSms = false;
        this.toastService.showError(err.error?.message || 'Error occurred while triggering test SMS');
      }
    });
  }

  saveSettings(): void {
    this.isSaving = true;
    this.bookingSettingService.updateSettings(this.settings).subscribe({
      next: (res) => {
        this.isSaving = false;
        if (res.success) {
          this.toastService.showSuccess('Payment & Auto-Assignment Settings saved successfully');
          this.loadSettings();
        }
      },
      error: (err) => {
        this.isSaving = false;
        this.toastService.showError(err.error?.message || 'Failed to save settings');
      }
    });
  }
}
