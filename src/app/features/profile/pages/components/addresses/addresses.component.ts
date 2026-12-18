import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastService } from '../../../../../core/services/toast.service';
import { ProfileAddressService } from '../../../services/profile-address.service';
import { Address } from '../../../models/address.interface';
import Swal from 'sweetalert2';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-addresses',
  styleUrl: './addresses.component.css',
  templateUrl: './addresses.component.html',
})
export class AddressesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly addressService = inject(ProfileAddressService);
  private readonly toast = inject(ToastService);

  addresses = signal<Address[]>([]);
  isLoadingAddresses = signal<boolean>(true);
  isSavingAddress = signal<boolean>(false);

  addressModalMode = signal<'add' | 'edit' | null>(null);
  editingAddressId = signal<string | null>(null);
  editingAddressName = signal<string>('');

  addressForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    details: ['', [Validators.required, Validators.minLength(3)]],
    phone: ['', [Validators.required, Validators.pattern(/^01[0125][0-9]{8}$/)]],
    city: ['', [Validators.required, Validators.minLength(2)]],
  });

  ngOnInit(): void {
    this.loadAddresses();
  }

  loadAddresses(): void {
    this.isLoadingAddresses.set(true);
    this.addressService.getLoggedUserAddresses().subscribe({
      next: (res) => {
        const list: Address[] = Array.isArray(res?.data) ? res.data : [];
        this.addresses.set(list);
        this.isLoadingAddresses.set(false);
      },
      error: () => {
        this.addresses.set([]);
        this.isLoadingAddresses.set(false);
      },
    });
  }

  openAddModal(): void {
    this.editingAddressId.set(null);
    this.editingAddressName.set('');
    this.addressForm.controls.name.enable();
    this.addressForm.reset({
      name: '',
      details: '',
      phone: '',
      city: '',
    });
    this.addressModalMode.set('add');
  }

  openEditModal(address: Address): void {
    this.editingAddressId.set(address._id);
    this.editingAddressName.set(address.name ?? '');
    this.addressForm.controls.name.disable();
    this.addressForm.reset({
      name: address.name ?? '',
      details: address.details ?? '',
      phone: address.phone ?? '',
      city: address.city ?? '',
    });
    this.addressModalMode.set('edit');
  }

  closeAddressModal(): void {
    this.addressModalMode.set(null);
    this.editingAddressId.set(null);
    this.editingAddressName.set('');
  }

  submitAddressForm(): void {
    const mode = this.addressModalMode();
    if (!mode || this.isSavingAddress()) {
      return;
    }

    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      return;
    }

    const raw = this.addressForm.getRawValue();
    this.isSavingAddress.set(true);

    if (mode === 'add') {
      const addPayload = {
        name: raw.name?.trim() ?? '',
        details: raw.details?.trim() ?? '',
        phone: raw.phone?.trim() ?? '',
        city: raw.city?.trim() ?? '',
      };

      this.addressService.addAddress(addPayload).subscribe({
        next: (res) => {
          this.isSavingAddress.set(false);
          if (res?.status === 'success') {
            this.toast.success('Address added successfully');
            this.closeAddressModal();
            if (Array.isArray(res?.data)) {
              this.addresses.set(res.data);
            } else {
              this.loadAddresses();
            }
          }
        },
        error: () => {
          this.isSavingAddress.set(false);
        },
      });
    } else {
      const addressId = this.editingAddressId();
      if (!addressId) {
        this.isSavingAddress.set(false);
        return;
      }

      const updatePayload = {
        details: raw.details?.trim() ?? '',
        phone: raw.phone?.trim() ?? '',
        city: raw.city?.trim() ?? '',
      };

      this.addressService.updateSpecificAddress(addressId, updatePayload).subscribe({
        next: (res) => {
          this.isSavingAddress.set(false);
          if (res?.status === 'success') {
            this.toast.success('Address updated successfully');
            this.closeAddressModal();

            const updatedAddr: Address | undefined = res?.data;
            if (updatedAddr?._id) {
              this.addresses.update((list) =>
                list.map((addr) => (addr._id === updatedAddr._id ? { ...addr, ...updatedAddr } : addr)),
              );
            } else {
              this.loadAddresses();
            }
          }
        },
        error: () => {
          this.isSavingAddress.set(false);
        },
      });
    }
  }

  confirmDeleteAddress(address: Address): void {
    Swal.fire({
      title: 'Delete Address?',
      text: `Are you sure you want to remove "${address.name || address.city}"?`,
      iconHtml: '<i class="fa-solid fa-trash-can text-red-500 text-2xl"></i>',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      buttonsStyling: false,
      customClass: {
        popup: 'rounded-2xl p-6 sm:p-7 max-w-md w-full border border-gray-100 shadow-xl',
        icon: 'w-16 h-16 bg-red-50 !border-0 flex items-center justify-center mx-auto mb-4',
        title: '!text-xl !sm:text-2xl !font-bold !text-slate-900 p-0 mb-2',
        htmlContainer: '!text-sm !text-gray-500 p-0 m-0 mb-6',
        actions: 'flex items-center justify-center gap-3 w-full m-0',
        cancelButton:
          'px-6 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-slate-800 font-semibold text-sm transition-colors cursor-pointer',
        confirmButton:
          'px-6 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold text-sm transition-colors cursor-pointer',
      },
    }).then((result) => {
      if (result.isConfirmed) {
        this.addressService.removeSpecificAddress(address._id).subscribe({
          next: (res) => {
            if (res?.status === 'success') {
              this.toast.success('Address deleted');
              if (Array.isArray(res?.data)) {
                this.addresses.set(res.data);
              } else {
                this.addresses.set(this.addresses().filter((a) => a._id !== address._id));
              }
            }
          }
        });
      }
    });
  }
}
