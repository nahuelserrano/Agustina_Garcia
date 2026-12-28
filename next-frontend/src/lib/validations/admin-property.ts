import { z } from 'zod';
import type { ImageItem, PropertyType } from '@/types/admin-property';

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const MIN_IMAGES = 1;
export const MAX_IMAGES = 20;

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;

const optionalNumber = z.preprocess(
  (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? undefined : Number(val)),
  z.number().finite().optional(),
);

const requiredPositiveInt = (msg: string) =>
  z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : Number(val)),
    z
      .number({ required_error: msg, invalid_type_error: msg })
      .int('Ingresá un número entero.')
      .positive('Debe ser mayor a 0.'),
  );

const TYPES_WITHOUT_CONDITION = new Set<PropertyType>(['lote', 'cochera']);

export const propertyFormSchema = z
  .object({
    type: z.enum(
      [
        'casa',
        'departamento',
        'campo',
        'local_comercial',
        'lote',
        'quinta',
        'galpon',
        'cabanas_hoteles_otros',
        'fondo_comercio',
        'cochera',
      ],
      { required_error: 'Elegí el tipo de propiedad.' },
    ),
    category: z.enum(['venta', 'alquiler', 'alquiler_temporario'], {
      required_error: 'Elegí si es venta, alquiler o alquiler temporario.',
    }),
    status: z
      .enum(['disponible', 'reservada', 'retasada', 'vendida', 'alquilada'])
      .default('disponible'),
    currency: z.enum(['USD', 'ARS']).default('USD'),
    price: requiredPositiveInt('Ingresá el precio.').refine(
      (n) => n <= 999_999_999,
      'El precio excede el límite permitido.',
    ),
    hidePrice: z.boolean().default(false),
    isMortgageEligible: z.boolean().default(false),
    city: z.string().trim().min(2, 'Ingresá la ciudad.').max(120),
    address: z
      .string()
      .trim()
      .min(5, 'La dirección debe tener al menos 5 caracteres.')
      .max(200, 'La dirección no puede exceder 200 caracteres.'),
    neighborhood: z.string().trim().max(150).optional(),
    lat: z
      .number({
        required_error: 'Marcá la ubicación de la propiedad en el mapa.',
        invalid_type_error: 'Marcá la ubicación de la propiedad en el mapa.',
      })
      .min(-90)
      .max(90),
    lng: z
      .number({
        required_error: 'Marcá la ubicación de la propiedad en el mapa.',
        invalid_type_error: 'Marcá la ubicación de la propiedad en el mapa.',
      })
      .min(-180)
      .max(180),
    surface: optionalNumber,
    constructedArea: optionalNumber,
    uncoveredSurface: optionalNumber,
    semicoveredSurface: optionalNumber,
    frontMs: optionalNumber,
    backgroundMs: optionalNumber,
    bedrooms: optionalNumber,
    bathrooms: optionalNumber,
    garage: optionalNumber,
    floors: optionalNumber,
    antiquity: optionalNumber,
    // El <select> vacío envía '', que un enum opcional rechaza.
    condition: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z
        .enum([
          'a_estrenar',
          'excelente',
          'muy_bueno',
          'bueno',
          'regular',
          'a_refaccionar',
          'a_demoler',
        ])
        .optional(),
    ),
    services: z.array(z.enum(['agua', 'luz', 'gas', 'internet', 'cloacas'])).default([]),
    description: z
      .string()
      .trim()
      .min(10, 'La descripción debe tener al menos 10 caracteres.')
      .max(1000, 'La descripción no puede exceder 1000 caracteres.'),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'departamento') {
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
          message: 'Informá 0 o más dormitorios (0 para monoambiente).',
        });
      }
      if (data.bathrooms === undefined || data.bathrooms < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bathrooms'],
          message: 'Los departamentos deben tener al menos 1 baño.',
        });
      }
    } else {
      if (data.surface === undefined || data.surface < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['surface'],
          message: 'Ingresá la superficie total (mayor a 0).',
        });
      }
    }

    if (data.type === 'casa') {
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

    if (!TYPES_WITHOUT_CONDITION.has(data.type) && !data.condition) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['condition'],
        message: 'Elegí el estado de conservación de la propiedad.',
      });
    }
  });

export type PropertyFormValues = z.infer<typeof propertyFormSchema>;

export function buildPropertyFormData(
  values: PropertyFormValues,
  images: ImageItem[],
  deletedImageIds: number[],
  mode: 'create' | 'edit',
): FormData {
  const formData = new FormData();

  const totalSurface =
    values.type === 'departamento'
      ? Math.round(
          (values.constructedArea ?? 0) +
            (values.semicoveredSurface ?? 0) +
            (values.uncoveredSurface ?? 0),
        )
      : Math.round(values.surface ?? 0);

  formData.append('type', values.type);
  formData.append('category', values.category);
  formData.append('status', values.status);
  formData.append('currency', values.currency);
  formData.append('price', String(Math.round(values.price)));
  formData.append('hidePrice', String(values.hidePrice));
  formData.append('isMortgageEligible', String(values.isMortgageEligible));
  formData.append('city', values.city);
  formData.append('address', values.address);
  if (values.neighborhood?.trim()) formData.append('neighborhood', values.neighborhood.trim());
  formData.append('lat', String(values.lat));
  formData.append('lng', String(values.lng));
  formData.append('surface', String(totalSurface));
  formData.append('description', values.description);
  formData.append('services', JSON.stringify(values.services ?? []));

  const optionalNumericFields: Array<[string, number | undefined]> = [
    ['constructedArea', values.constructedArea],
    ['uncoveredSurface', values.uncoveredSurface],
    ['semicoveredSurface', values.semicoveredSurface],
    ['frontMs', values.frontMs],
    ['backgroundMs', values.backgroundMs],
    ['bedrooms', values.bedrooms],
    ['bathrooms', values.bathrooms],
    ['garage', values.garage],
    ['floors', values.floors],
    ['antiquity', values.antiquity],
  ];

  for (const [key, value] of optionalNumericFields) {
    if (value !== undefined && Number.isFinite(value)) {
      formData.append(key, String(value));
    }
  }

  if (values.condition && !TYPES_WITHOUT_CONDITION.has(values.type)) {
    formData.append('condition', values.condition);
  }

  const existingImages = images.filter((img) => img.type === 'existing');
  const newImages = images.filter((img) => img.type === 'new');

  for (const img of newImages) {
    formData.append('images', img.file);
  }

  formData.append(
    'imageMetadata',
    JSON.stringify(newImages.map((img) => ({ position: img.position, isMain: img.isMain }))),
  );

  if (mode === 'edit') {
    formData.append(
      'existingImages',
      JSON.stringify(
        existingImages.map((img) => ({
          id: img.id,
          position: img.position,
          isMain: img.isMain,
        })),
      ),
    );
    formData.append('deletedImageIds', JSON.stringify(deletedImageIds));
  }

  return formData;
}
