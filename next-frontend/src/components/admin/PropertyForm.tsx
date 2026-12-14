'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2, Loader2, Save } from 'lucide-react';
import { createAdminProperty, updateAdminProperty } from '@/lib/api/admin-properties';
import {
  buildPropertyFormData,
  MIN_IMAGES,
  propertyFormSchema,
  type PropertyFormValues,
} from '@/lib/validations/admin-property';
import type { AdminProperty, ImageItem } from '@/types/admin-property';
import BasicInfoSection from './form-sections/BasicInfoSection';
import PriceSection from './form-sections/PriceSection';
import LocationSection from './form-sections/LocationSection';
import DetailsSection from './form-sections/DetailsSection';
import DescriptionSection from './form-sections/DescriptionSection';
import MediaSection from './form-sections/MediaSection';

interface PropertyFormProps {
  mode: 'create' | 'edit';
  initialProperty?: AdminProperty;
}

export default function PropertyForm({ mode, initialProperty }: PropertyFormProps) {
  const router = useRouter();
  const topRef = useRef<HTMLDivElement>(null);

  const [images, setImages] = useState<ImageItem[]>(() =>
    initialProperty
      ? initialProperty.images.map((img) => ({
          type: 'existing',
          id: img.id,
          url: img.url,
          position: img.position,
          isMain: img.isMain,
        }))
      : [],
  );
  const [deletedImageIds, setDeletedImageIds] = useState<number[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PropertyFormValues>({
    resolver: zodResolver(propertyFormSchema),
    defaultValues: initialProperty
      ? {
          type: initialProperty.type,
          category: initialProperty.category,
          status: initialProperty.status,
          currency: initialProperty.currency,
          price: initialProperty.price,
          hidePrice: initialProperty.hidePrice,
          isMortgageEligible: Boolean(initialProperty.isMortgageEligible),
          city: initialProperty.city,
          address: initialProperty.address,
          neighborhood: initialProperty.neighborhood ?? '',
          lat: initialProperty.lat,
          lng: initialProperty.lng,
          surface: initialProperty.surface,
          constructedArea: initialProperty.constructedArea ?? undefined,
          uncoveredSurface: initialProperty.uncoveredSurface ?? undefined,
          semicoveredSurface: initialProperty.semicoveredSurface ?? undefined,
          frontMs: initialProperty.frontMs ?? undefined,
          backgroundMs: initialProperty.backgroundMs ?? undefined,
          bedrooms: initialProperty.bedrooms ?? undefined,
          bathrooms: initialProperty.bathrooms ?? undefined,
          garage: initialProperty.garage ?? undefined,
          floors: initialProperty.floors ?? undefined,
          antiquity: initialProperty.antiquity ?? undefined,
          condition: initialProperty.condition ?? undefined,
          services: initialProperty.services ?? [],
          description: initialProperty.description,
        }
      : {
          status: 'disponible',
          currency: 'USD',
          hidePrice: false,
          isMortgageEligible: false,
          city: 'Tandil',
          address: '',
          neighborhood: '',
          services: [],
          description: '',
        },
  });

  const imagesRef = useRef<ImageItem[]>(images);
  imagesRef.current = images;

  // Limpiar object URLs creadas en cliente al desmontar
  useEffect(() => {
    return () => {
      for (const img of imagesRef.current) {
        if (img.type === 'new') URL.revokeObjectURL(img.preview);
      }
    };
  }, []);

  const handleImagesChange = (nextImages: ImageItem[], deletedExistingId?: number) => {
    setImages(nextImages);
    if (deletedExistingId !== undefined) {
      setDeletedImageIds((prev) =>
        prev.includes(deletedExistingId) ? prev : [...prev, deletedExistingId],
      );
    }
    if (nextImages.length >= MIN_IMAGES) {
      setImageError(null);
    }
  };

  const onSubmit = async (values: PropertyFormValues) => {
    setSubmitError(null);

    if (images.length < MIN_IMAGES) {
      setImageError('Agregá al menos una foto de la propiedad.');
      return;
    }

    try {
      const formData = buildPropertyFormData(values, images, deletedImageIds, mode);
      if (mode === 'create') {
        await createAdminProperty(formData);
      } else {
        await updateAdminProperty(initialProperty!.id, formData);
      }

      setIsSuccess(true);
      window.setTimeout(() => {
        router.push('/administracion');
        router.refresh();
      }, 900);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Ocurrió un error al guardar.');
    }
  };

  const onInvalid = () => {
    if (images.length < MIN_IMAGES) {
      setImageError('Agregá al menos una foto de la propiedad.');
    }
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div ref={topRef} className="container-max max-w-4xl py-10">
      <Link
        href="/administracion"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-noche/70 transition-colors hover:text-verde"
      >
        <ArrowLeft size={16} aria-hidden />
        Volver al listado
      </Link>

      <div className="mb-8">
        <h1 className="font-sans text-3xl font-semibold text-noche">
          {mode === 'create' ? 'Nueva propiedad' : `Editar propiedad: ${initialProperty?.address}`}
        </h1>
        <p className="mt-1.5 text-sm text-noche/65">
          Completá los datos de la publicación. Una vez guardada en estado activa, se mostrará en tu
          sitio web junto a las propiedades de TandilProp.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6" noValidate>
        <BasicInfoSection mode={mode} register={register} errors={errors} />

        <PriceSection register={register} errors={errors} />

        <LocationSection
          control={control}
          register={register}
          setValue={setValue}
          errors={errors}
        />

        <DetailsSection
          control={control}
          register={register}
          setValue={setValue}
          errors={errors}
        />

        <DescriptionSection control={control} register={register} errors={errors} />

        <MediaSection images={images} onChange={handleImagesChange} error={imageError} />

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <Link
            href="/administracion"
            className="rounded-xl border border-arena bg-white px-5 py-3 text-sm font-medium text-noche/80 transition-colors hover:bg-crema-50"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || isSuccess}
            className="btn btn-primary gap-2 px-6 py-3 text-sm disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 size={18} className="animate-spin" aria-hidden />
            ) : (
              <Save size={18} aria-hidden />
            )}
            <span>
              {isSubmitting
                ? 'Guardando...'
                : mode === 'create'
                  ? 'Publicar propiedad'
                  : 'Guardar cambios'}
            </span>
          </button>
        </div>

        {isSuccess && (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-800">
            <CheckCircle2 size={20} className="shrink-0" aria-hidden />
            <span>
              {mode === 'create'
                ? '¡Propiedad publicada con éxito! Redirigiendo al panel...'
                : '¡Cambios guardados con éxito! Redirigiendo al panel...'}
            </span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
          >
            {submitError}
          </div>
        )}
      </form>
    </div>
  );
}
