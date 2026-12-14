import {
  CurrencyEnum,
  OperationEnum,
  PropertyConditionEnum,
  PropertyStatusEnum,
  PropertyTypeEnum,
  ServiceEnum,
} from '@prisma/client';
import { z } from 'zod';

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const MIN_IMAGES = 1;
export const MAX_IMAGES = 20;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export const imageMetadataItemSchema = z.object({
  position: z.number().int().min(0).max(MAX_IMAGES - 1),
  isMain: z.boolean(),
});

export const existingImageItemSchema = z.object({
  id: z.number().int().positive(),
  position: z.number().int().min(0).max(MAX_IMAGES - 1),
  isMain: z.boolean(),
});

export function validateCombinedImageMetadata(
  items: Array<{ position: number; isMain: boolean }>,
): string | null {
  if (items.length < MIN_IMAGES) {
    return `Debe haber al menos ${MIN_IMAGES} imagen.`;
  }
  if (items.length > MAX_IMAGES) {
    return `No se permiten más de ${MAX_IMAGES} imágenes.`;
  }
  const mainCount = items.filter((item) => item.isMain).length;
  if (mainCount !== 1) {
    return 'Debe haber exactamente una imagen marcada como principal.';
  }
  const positions = items.map((item) => item.position).sort((a, b) => a - b);
  for (let i = 0; i < positions.length; i += 1) {
    if (positions[i] !== i) {
      return 'Las posiciones de las imágenes deben ser únicas y consecutivas desde 0.';
    }
  }
  return null;
}

const optionalPositiveNumber = (field: string) =>
  z
    .number()
    .positive(`${field} debe ser mayor a 0`)
    .max(999_999, `${field} excede el límite permitido`)
    .finite(`${field} debe ser un número válido`)
    .optional();

const optionalNonNegativeFloat = (field: string) =>
  z
    .number()
    .min(0, `${field} no puede ser menor que 0`)
    .max(999_999, `${field} excede el límite permitido`)
    .finite(`${field} debe ser un número válido`)
    .optional();

const propertyBaseSchema = z.object({
  type: z.nativeEnum(PropertyTypeEnum, {
    errorMap: () => ({ message: 'Elegí el tipo de propiedad.' }),
  }),
  category: z.nativeEnum(OperationEnum, {
    errorMap: () => ({ message: 'Elegí si es venta, alquiler o alquiler temporario.' }),
  }),
  status: z.nativeEnum(PropertyStatusEnum).default(PropertyStatusEnum.disponible),
  price: z
    .number({ required_error: 'Ingresá el precio.', invalid_type_error: 'Ingresá un precio válido.' })
    .int('El precio debe ser un número entero.')
    .positive('El precio debe ser mayor a 0.')
    .max(999_999_999, 'El precio excede el límite permitido.'),
  currency: z.nativeEnum(CurrencyEnum).default(CurrencyEnum.USD),
  hidePrice: z.boolean().default(false),
  isMortgageEligible: z.boolean().optional(),
  address: z
    .string({ required_error: 'Escribí la dirección de la propiedad.' })
    .trim()
    .min(5, 'La dirección debe tener al menos 5 caracteres.')
    .max(200, 'La dirección no puede exceder 200 caracteres.'),
  city: z
    .string()
    .trim()
    .min(2, 'La ciudad debe tener al menos 2 caracteres.')
    .max(120, 'La ciudad no puede exceder 120 caracteres.')
    .default('Tandil'),
  neighborhood: z.string().trim().max(150).optional(),
  lat: z
    .number({ required_error: 'Marcá la ubicación de la propiedad en el mapa.' })
    .finite()
    .min(-90)
    .max(90),
  lng: z
    .number({ required_error: 'Marcá la ubicación de la propiedad en el mapa.' })
    .finite()
    .min(-180)
    .max(180),
  surface: z
    .number({ required_error: 'Ingresá la superficie.' })
    .int('La superficie debe ser un número entero.')
    .positive('La superficie debe ser mayor a 0.')
    .max(999_999, 'La superficie excede el límite permitido.'),
  constructedArea: optionalPositiveNumber('La superficie cubierta').transform((v) =>
    v !== undefined ? Math.round(v) : undefined,
  ),
  uncoveredSurface: optionalPositiveNumber('La superficie descubierta').transform((v) =>
    v !== undefined ? Math.round(v) : undefined,
  ),
  semicoveredSurface: optionalPositiveNumber('La superficie semicubierta').transform((v) =>
    v !== undefined ? Math.round(v) : undefined,
  ),
  frontMs: optionalNonNegativeFloat('El frente del lote'),
  backgroundMs: optionalNonNegativeFloat('El fondo del lote'),
  bedrooms: z.number().int().min(0).max(50).optional(),
  bathrooms: z.number().int().min(0).max(50).optional(),
  garage: z.number().int().min(0).max(50).optional(),
  floors: z.number().int().min(1).max(200).optional(),
  antiquity: z.number().int().min(0).max(500).optional(),
  condition: z.nativeEnum(PropertyConditionEnum).optional(),
  services: z.array(z.nativeEnum(ServiceEnum)).default([]),
  description: z
    .string({ required_error: 'Escribí una descripción de la propiedad.' })
    .trim()
    .min(10, 'La descripción debe tener al menos 10 caracteres.')
    .max(1000, 'La descripción no puede exceder 1000 caracteres.'),
});

const TYPES_WITHOUT_CONDITION = new Set<PropertyTypeEnum>([
  PropertyTypeEnum.lote,
  PropertyTypeEnum.cochera,
]);

export const adminPropertySchema = propertyBaseSchema.superRefine((data, ctx) => {
  if (data.type === PropertyTypeEnum.casa) {
    if (data.bedrooms === undefined || data.bedrooms < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bedrooms'],
        message: 'El número de dormitorios es requerido para casas.',
      });
    }
    if (data.bathrooms === undefined || data.bathrooms < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bathrooms'],
        message: 'El número de baños es requerido para casas.',
      });
    }
  }

  if (data.type === PropertyTypeEnum.departamento) {
    if (data.constructedArea === undefined || data.constructedArea < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['constructedArea'],
        message: 'Los departamentos deben tener superficie cubierta.',
      });
    }
    if (data.bedrooms === undefined || data.bedrooms < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bedrooms'],
        message: 'Los departamentos deben informar 0 o más dormitorios.',
      });
    }
    if (data.bathrooms === undefined || data.bathrooms < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['bathrooms'],
        message: 'Los departamentos deben tener al menos 1 baño.',
      });
    }
  }

  if (!TYPES_WITHOUT_CONDITION.has(data.type) && !data.condition) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['condition'],
      message: 'Elegí el estado de conservación de la propiedad.',
    });
  }
});

export type AdminPropertyInput = z.infer<typeof adminPropertySchema>;

export const updateStatusSchema = z.object({
  status: z.nativeEnum(PropertyStatusEnum, {
    errorMap: () => ({ message: 'Estado de propiedad inválido.' }),
  }),
});

function toOptionalNumber(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toOptionalInt(raw: unknown): number | undefined {
  const num = toOptionalNumber(raw);
  return num !== undefined ? Math.round(num) : undefined;
}

function toOptionalBoolean(raw: unknown): boolean | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'boolean') return raw;
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return undefined;
}

function toOptionalString(raw: unknown): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  const trimmed = String(raw).trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toServicesArray(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Convierte el cuerpo multipart/form-data en un objeto tipado listo para Zod.
 * Para departamentos, normaliza `surface = constructedArea + semicoveredSurface + uncoveredSurface`.
 */
export function parseRawPropertyFormBody(raw: Record<string, unknown>): Record<string, unknown> {
  const type = toOptionalString(raw.type);
  const constructedArea = toOptionalInt(raw.constructedArea);
  const uncoveredSurface = toOptionalInt(raw.uncoveredSurface);
  const semicoveredSurface = toOptionalInt(raw.semicoveredSurface);
  let surface = toOptionalInt(raw.surface);

  if (type === PropertyTypeEnum.departamento) {
    const covered = constructedArea ?? surface ?? 0;
    const semi = semicoveredSurface ?? 0;
    const uncov = uncoveredSurface ?? 0;
    surface = covered + semi + uncov;
  }

  return {
    type,
    category: toOptionalString(raw.category),
    status: toOptionalString(raw.status) ?? PropertyStatusEnum.disponible,
    price: toOptionalInt(raw.price),
    currency: toOptionalString(raw.currency) ?? CurrencyEnum.USD,
    hidePrice: toOptionalBoolean(raw.hidePrice) ?? false,
    isMortgageEligible: toOptionalBoolean(raw.isMortgageEligible),
    address: toOptionalString(raw.address),
    city: toOptionalString(raw.city) ?? 'Tandil',
    neighborhood: toOptionalString(raw.neighborhood),
    lat: toOptionalNumber(raw.lat ?? raw.latitude),
    lng: toOptionalNumber(raw.lng ?? raw.longitude),
    surface,
    constructedArea:
      type === PropertyTypeEnum.departamento ? (constructedArea ?? toOptionalInt(raw.surface)) : constructedArea,
    uncoveredSurface: type === PropertyTypeEnum.departamento ? uncoveredSurface : undefined,
    semicoveredSurface: type === PropertyTypeEnum.departamento ? semicoveredSurface : undefined,
    frontMs: type === PropertyTypeEnum.lote ? toOptionalNumber(raw.frontMs) : undefined,
    backgroundMs: type === PropertyTypeEnum.lote ? toOptionalNumber(raw.backgroundMs) : undefined,
    bedrooms: toOptionalInt(raw.bedrooms),
    bathrooms: toOptionalInt(raw.bathrooms),
    garage: toOptionalInt(raw.garage),
    floors: toOptionalInt(raw.floors),
    antiquity: toOptionalInt(raw.antiquity),
    condition: toOptionalString(raw.condition),
    services: toServicesArray(raw.services),
    description: toOptionalString(raw.description),
  };
}
