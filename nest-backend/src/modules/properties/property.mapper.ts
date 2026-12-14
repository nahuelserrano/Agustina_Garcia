import { Property, PropertyImage, PropertyStatusEnum } from '@prisma/client';
import { CurrencyEnum, PublicPropertyDto } from './dto/properties.dto';

export const LOCAL_ID_PREFIX = 'local-';

export const ACTIVE_PROPERTY_STATUSES: PropertyStatusEnum[] = [
  PropertyStatusEnum.disponible,
  PropertyStatusEnum.reservada,
  PropertyStatusEnum.retasada,
];

export const CLOSED_PROPERTY_STATUSES: PropertyStatusEnum[] = [
  PropertyStatusEnum.vendida,
  PropertyStatusEnum.alquilada,
];

export type LocalPropertyWithImages = Property & { images: PropertyImage[] };

export function toPublicLocalId(id: number): string {
  return `${LOCAL_ID_PREFIX}${id}`;
}

export function parseLocalId(rawId: string): number | null {
  if (!rawId.startsWith(LOCAL_ID_PREFIX)) return null;
  const numericPart = rawId.slice(LOCAL_ID_PREFIX.length);
  const parsed = Number(numericPart);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export function sortPropertyImages(images: PropertyImage[]): PropertyImage[] {
  return [...images].sort((a, b) => {
    if (a.isMain !== b.isMain) return a.isMain ? -1 : 1;
    return a.position - b.position;
  });
}

export function mapLocalPropertyToPublicDto(property: LocalPropertyWithImages): PublicPropertyDto {
  const title = [property.address, property.city].filter(Boolean).join(', ');
  const sortedImages = sortPropertyImages(property.images);

  return {
    id: toPublicLocalId(property.id),
    slug: property.slug,
    title,
    description: property.description,
    operation: property.category,
    propertyType: property.type,
    price: {
      currency: property.currency as CurrencyEnum,
      amount: property.hidePrice ? 0 : property.price,
      hidden: property.hidePrice,
    },
    location: {
      city: property.city,
      address: property.address,
      ...(property.neighborhood ? { neighborhood: property.neighborhood } : {}),
      coordinates: {
        lat: property.lat,
        lng: property.lng,
      },
    },
    features: {
      ...(property.bedrooms != null ? { rooms: property.bedrooms, bedrooms: property.bedrooms } : {}),
      ...(property.bathrooms != null ? { bathrooms: property.bathrooms } : {}),
      ...(property.constructedArea != null ? { coveredSurface: property.constructedArea } : {}),
      ...(property.surface != null ? { totalSurface: property.surface } : {}),
      ...(property.garage != null ? { garage: property.garage } : {}),
    },
    images: sortedImages.map((img) => img.url),
    publishedAt: property.publishedAt.toISOString(),
    ...(property.condition ? { condition: property.condition } : {}),
    ...(property.antiquity != null ? { antiquityYears: property.antiquity } : {}),
    ...(property.services.length > 0 ? { services: property.services } : {}),
    ...(property.isMortgageEligible != null
      ? { isMortgageEligible: property.isMortgageEligible }
      : {}),
  };
}

export function buildPropertySlug(
  type: string,
  category: string,
  address: string,
  city: string,
): string {
  const base = [type, category, address, city]
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base || 'propiedad'}-${suffix}`;
}
