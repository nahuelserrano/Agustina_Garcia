export type PropertyType =
  | 'casa'
  | 'departamento'
  | 'campo'
  | 'local_comercial'
  | 'lote'
  | 'quinta'
  | 'galpon'
  | 'cabanas_hoteles_otros'
  | 'fondo_comercio'
  | 'cochera';

export type PropertyOperation = 'venta' | 'alquiler' | 'alquiler_temporario';

export type PropertyCurrency = 'USD' | 'ARS';

export type PropertyStatus =
  | 'disponible'
  | 'reservada'
  | 'retasada'
  | 'vendida'
  | 'alquilada';

export type PropertyCondition =
  | 'a_estrenar'
  | 'excelente'
  | 'muy_bueno'
  | 'bueno'
  | 'regular'
  | 'a_refaccionar'
  | 'a_demoler';

export type PropertyService = 'agua' | 'luz' | 'gas' | 'internet' | 'cloacas';

export type AdminPublicationView = 'all' | 'active' | 'closed';

export interface AdminUser {
  id: number;
  email: string;
  name: string;
}

export interface AdminPropertyImage {
  id: number;
  url: string;
  position: number;
  isMain: boolean;
}

export interface AdminProperty {
  id: number;
  slug: string;
  status: PropertyStatus;
  type: PropertyType;
  category: PropertyOperation;
  price: number;
  currency: PropertyCurrency;
  hidePrice: boolean;
  isMortgageEligible: boolean | null;
  address: string;
  city: string;
  neighborhood: string | null;
  lat: number;
  lng: number;
  surface: number;
  constructedArea: number | null;
  uncoveredSurface: number | null;
  semicoveredSurface: number | null;
  frontMs: number | null;
  backgroundMs: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  garage: number | null;
  floors: number | null;
  antiquity: number | null;
  condition: PropertyCondition | null;
  services: PropertyService[];
  description: string;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
  images: AdminPropertyImage[];
}

export interface ExistingImageItem {
  type: 'existing';
  id: number;
  url: string;
  position: number;
  isMain: boolean;
}

export interface NewImageItem {
  type: 'new';
  file: File;
  preview: string;
  position: number;
  isMain: boolean;
}

export type ImageItem = ExistingImageItem | NewImageItem;

export interface CitySuggestion {
  name: string;
  province: string;
  lat: number;
  lng: number;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  neighborhood?: string;
}

export const PROPERTY_TYPE_OPTIONS: Array<{ value: PropertyType; label: string }> = [
  { value: 'casa', label: 'Casa' },
  { value: 'departamento', label: 'Departamento' },
  { value: 'lote', label: 'Lote' },
  { value: 'quinta', label: 'Quinta' },
  { value: 'campo', label: 'Campo' },
  { value: 'local_comercial', label: 'Local comercial' },
  { value: 'galpon', label: 'Galpón' },
  { value: 'cochera', label: 'Cochera' },
  { value: 'fondo_comercio', label: 'Fondo de comercio' },
  { value: 'cabanas_hoteles_otros', label: 'Cabañas, hoteles y otros' },
];

export const OPERATION_OPTIONS: Array<{ value: PropertyOperation; label: string }> = [
  { value: 'venta', label: 'Venta' },
  { value: 'alquiler', label: 'Alquiler' },
  { value: 'alquiler_temporario', label: 'Alquiler temporario' },
];

export const ACTIVE_PROPERTY_STATUSES = new Set<PropertyStatus>([
  'disponible',
  'reservada',
  'retasada',
]);

export const CLOSED_PROPERTY_STATUSES = new Set<PropertyStatus>(['vendida', 'alquilada']);

export const STATUS_OPTIONS: Array<{ value: PropertyStatus; label: string }> = [
  { value: 'disponible', label: 'Disponible' },
  { value: 'reservada', label: 'Reservada' },
  { value: 'retasada', label: 'Retasada' },
  { value: 'vendida', label: 'Vendida' },
  { value: 'alquilada', label: 'Alquilada' },
];

export const CONDITION_OPTIONS: Array<{ value: PropertyCondition; label: string }> = [
  { value: 'a_estrenar', label: 'A estrenar' },
  { value: 'excelente', label: 'Excelente' },
  { value: 'muy_bueno', label: 'Muy bueno' },
  { value: 'bueno', label: 'Bueno' },
  { value: 'regular', label: 'Regular' },
  { value: 'a_refaccionar', label: 'A refaccionar' },
  { value: 'a_demoler', label: 'A demoler' },
];

export const SERVICE_OPTIONS: Array<{ value: PropertyService; label: string }> = [
  { value: 'agua', label: 'Agua corriente' },
  { value: 'luz', label: 'Luz' },
  { value: 'gas', label: 'Gas' },
  { value: 'internet', label: 'Internet' },
  { value: 'cloacas', label: 'Cloacas' },
];
