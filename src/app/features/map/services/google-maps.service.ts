import { Injectable } from '@angular/core';

declare global {
  interface Window {
    darnaGoogleMapsConfig?: { apiKey: string };
    darnaGoogleMapsCallback?: () => void;
  }
}

@Injectable({ providedIn: 'root' })
export class GoogleMapsService {
  private loading?: Promise<void>;

  load(): Promise<void> {
    if (window.google?.maps) return Promise.resolve();

    const apiKey = window.darnaGoogleMapsConfig?.apiKey.trim();
    if (!apiKey) {
      return Promise.reject(
        new Error('Ajoutez votre clé Google Maps dans public/google-maps-config.js.'),
      );
    }

    if (!this.loading) {
      this.loading = new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.async = true;
        script.defer = true;
        window.darnaGoogleMapsCallback = () => {
          delete window.darnaGoogleMapsCallback;
          resolve();
        };
        script.onerror = () => {
          delete window.darnaGoogleMapsCallback;
          this.loading = undefined;
          reject(new Error('Google Maps n’a pas pu être chargé. Vérifiez la clé et les API activées.'));
        };
        script.src =
          `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}` +
          '&callback=darnaGoogleMapsCallback&v=weekly';
        document.head.appendChild(script);
      });
    }

    return this.loading;
  }
}
