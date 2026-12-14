'use client';

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
import { prepareImageForUpload } from '@/lib/image-compression';
import { MAX_IMAGES } from '@/lib/validations/admin-property';
import type { ImageItem } from '@/types/admin-property';

interface MediaSectionProps {
  images: ImageItem[];
  onChange: (nextImages: ImageItem[], deletedExistingId?: number) => void;
  error?: string | null;
}

function normalizeImages(list: ImageItem[]): ImageItem[] {
  if (list.length === 0) return [];
  const hasMain = list.some((img) => img.isMain);
  return list.map((img, idx) => ({
    ...img,
    position: idx,
    isMain: hasMain ? img.isMain : idx === 0,
  }));
}

export default function MediaSection({ images, onChange, error }: MediaSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);

  const handleFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setUploadErrors([`Alcanzaste el máximo de ${MAX_IMAGES} imágenes.`]);
      return;
    }

    const toProcess = incoming.slice(0, remainingSlots);
    const errorsFound: string[] = [];
    if (incoming.length > remainingSlots) {
      errorsFound.push(`Solo se agregaron ${remainingSlots} fotos para respetar el límite de ${MAX_IMAGES}.`);
    }

    setProcessing(true);

    const settled = await Promise.allSettled(
      toProcess.map(async (file) => {
        const prepared = await prepareImageForUpload(file);
        return { prepared, preview: URL.createObjectURL(prepared) };
      }),
    );

    const created: ImageItem[] = [];
    settled.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        created.push({
          type: 'new',
          file: result.value.prepared,
          preview: result.value.preview,
          position: images.length + created.length,
          isMain: images.length === 0 && created.length === 0,
        });
      } else {
        const err = result.reason;
        errorsFound.push(
          err instanceof Error ? err.message : `No se pudo procesar "${toProcess[idx].name}".`,
        );
      }
    });

    setProcessing(false);
    setUploadErrors(errorsFound);

    if (created.length > 0) {
      onChange(normalizeImages([...images, ...created]));
    }
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void handleFiles(e.target.files);
      e.target.value = '';
    }
  };

  const onDropFiles = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files?.length) {
      void handleFiles(e.dataTransfer.files);
    }
  };

  const setAsMain = (index: number) => {
    const updated = images.map((img, i) => ({
      ...img,
      isMain: i === index,
    }));
    onChange(normalizeImages(updated));
  };

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    const copy = [...images];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    onChange(normalizeImages(copy));
  };

  const removeImage = (index: number) => {
    const target = images[index];
    if (target.type === 'new') {
      URL.revokeObjectURL(target.preview);
    }
    const next = images.filter((_, i) => i !== index);
    onChange(normalizeImages(next), target.type === 'existing' ? target.id : undefined);
  };

  return (
    <section className="rounded-2xl border border-arena bg-white p-6 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-sans text-xl font-semibold text-noche">Fotos de la propiedad</h2>
        <span className="text-xs font-medium text-noche/60">
          {images.length} / {MAX_IMAGES} fotos · Máx. 5 MB c/u
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={onDropFiles}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${isDraggingOver
            ? 'border-verde bg-verde/5'
            : 'border-arena bg-crema-50/60 hover:border-verde'
          }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
          multiple
          onChange={onInputChange}
          className="hidden"
        />
        {processing ? (
          <>
            <Loader2 size={32} className="animate-spin text-verde" aria-hidden />
            <p className="mt-3 text-sm font-medium text-noche">Optimizando imágenes...</p>
          </>
        ) : (
          <>
            <ImagePlus size={32} className="text-verde" aria-hidden />
            <p className="mt-3 text-sm font-semibold text-noche">
              Arrastrá las fotos acá o hacé clic para elegirlas
            </p>
            <p className="mt-1 text-xs text-noche/60">
              Se optimizan automáticamente antes de subir.
            </p>
          </>
        )}
      </div>

      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}

      {uploadErrors.length > 0 && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          {uploadErrors.map((msg, i) => (
            <p key={i}>{msg}</p>
          ))}
        </div>
      )}

      {images.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((img, idx) => {
            const src = img.type === 'existing' ? img.url : img.preview;
            const key = img.type === 'existing' ? `existing-${img.id}` : `new-${img.preview}`;
            return (
              <div
                key={key}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) {
                    moveImage(dragIndex, idx);
                    setDragIndex(null);
                  }
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`group relative overflow-hidden rounded-xl border bg-crema-50 transition-all ${img.isMain ? 'border-verde ring-2 ring-verde/30' : 'border-arena'
                  }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`Foto ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />

                  {img.isMain && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-verde px-2.5 py-0.5 text-[11px] font-semibold text-white shadow">
                      <Star size={11} className="fill-current" aria-hidden />
                      Portada
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1 bg-white px-2 py-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveImage(idx, idx - 1)}
                      disabled={idx === 0}
                      aria-label="Mover a la izquierda"
                      className="rounded-md p-1 text-noche/65 hover:bg-crema-50 hover:text-noche disabled:opacity-30"
                    >
                      <ArrowLeft size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImage(idx, idx + 1)}
                      disabled={idx === images.length - 1}
                      aria-label="Mover a la derecha"
                      className="rounded-md p-1 text-noche/65 hover:bg-crema-50 hover:text-noche disabled:opacity-30"
                    >
                      <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {!img.isMain && (
                      <button
                        type="button"
                        onClick={() => setAsMain(idx)}
                        title="Marcar como portada"
                        className="rounded-md px-1.5 py-1 text-[11px] font-medium text-noche/70 hover:bg-crema-50 hover:text-verde"
                      >
                        Portada
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      aria-label="Eliminar foto"
                      className="rounded-md p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
