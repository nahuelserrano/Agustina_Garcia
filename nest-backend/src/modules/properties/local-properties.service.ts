import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { PrismaService } from '../../prisma/prisma.service';
import { CloudinaryService, UploadedCloudinaryImage } from './cloudinary.service';
import {
  adminPropertySchema,
  existingImageItemSchema,
  imageMetadataItemSchema,
  parseRawPropertyFormBody,
  updateStatusSchema,
  validateCombinedImageMetadata,
} from './dto/admin-property.dto';
import {
  ACTIVE_PROPERTY_STATUSES,
  buildPropertySlug,
  CLOSED_PROPERTY_STATUSES,
  LocalPropertyWithImages,
  sortPropertyImages,
} from './property.mapper';

export type AdminPublicationView = 'all' | 'active' | 'closed';

@Injectable()
export class LocalPropertiesService {
  private readonly logger = new Logger(LocalPropertiesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async findAllAdmin(params?: { q?: string; view?: AdminPublicationView }) {
    const where: Prisma.PropertyWhereInput = {};
    const q = params?.q?.trim();

    if (q) {
      where.OR = [
        { address: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
        { neighborhood: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (params?.view === 'active') {
      where.status = { in: ACTIVE_PROPERTY_STATUSES };
    } else if (params?.view === 'closed') {
      where.status = { in: CLOSED_PROPERTY_STATUSES };
    }

    const items = await this.prisma.property.findMany({
      where,
      include: { images: true },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    });

    return items.map((item) => this.serializeAdminProperty(item));
  }

  async findOneAdmin(id: number) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: { images: true },
    });

    if (!property) {
      throw new NotFoundException('Propiedad no encontrada.');
    }

    return this.serializeAdminProperty(property);
  }

  async create(rawBody: Record<string, unknown>, files: Express.Multer.File[]) {
    const data = this.validatePropertyBody(rawBody);
    const imageMetadata = this.parseJsonArray(rawBody.imageMetadata, imageMetadataItemSchema, 'imageMetadata');

    if (files.length !== imageMetadata.length) {
      throw new BadRequestException('La cantidad de imágenes y imageMetadata no coincide.');
    }

    const imageError = validateCombinedImageMetadata(imageMetadata);
    if (imageError) {
      throw new BadRequestException(imageError);
    }

    const uploaded = await this.cloudinaryService.uploadMultiple(files);

    try {
      const slug = buildPropertySlug(data.type, data.category, data.address, data.city);

      const created = await this.prisma.property.create({
        data: {
          slug,
          status: data.status,
          type: data.type,
          category: data.category,
          price: data.price,
          currency: data.currency,
          hidePrice: data.hidePrice,
          isMortgageEligible: data.isMortgageEligible ?? null,
          address: data.address,
          city: data.city,
          neighborhood: data.neighborhood ?? null,
          lat: data.lat,
          lng: data.lng,
          surface: data.surface,
          constructedArea: data.constructedArea ?? null,
          uncoveredSurface: data.uncoveredSurface ?? null,
          semicoveredSurface: data.semicoveredSurface ?? null,
          frontMs: data.frontMs ?? null,
          backgroundMs: data.backgroundMs ?? null,
          bedrooms: data.bedrooms ?? null,
          bathrooms: data.bathrooms ?? null,
          garage: data.garage ?? null,
          floors: data.floors ?? null,
          antiquity: data.antiquity ?? null,
          condition: data.condition ?? null,
          services: data.services,
          description: data.description,
          images: {
            create: uploaded.map((img, idx) => ({
              url: img.url,
              cloudinaryPublicId: img.publicId,
              position: imageMetadata[idx].position,
              isMain: imageMetadata[idx].isMain,
            })),
          },
        },
        include: { images: true },
      });

      return this.serializeAdminProperty(created);
    } catch (error) {
      await this.cleanupUploadedImages(uploaded);
      throw error;
    }
  }

  async update(id: number, rawBody: Record<string, unknown>, files: Express.Multer.File[]) {
    const existing = await this.prisma.property.findUnique({
      where: { id },
      include: { images: true },
    });

    if (!existing) {
      throw new NotFoundException('Propiedad no encontrada.');
    }

    const data = this.validatePropertyBody(rawBody);
    const existingImages = this.parseJsonArray(
      rawBody.existingImages ?? '[]',
      existingImageItemSchema,
      'existingImages',
    );
    const deletedImageIds = this.parseDeletedIds(rawBody.deletedImageIds ?? '[]');
    const newImageMetadata = this.parseJsonArray(
      rawBody.imageMetadata ?? '[]',
      imageMetadataItemSchema,
      'imageMetadata',
    );

    if (files.length !== newImageMetadata.length) {
      throw new BadRequestException('La cantidad de imágenes nuevas y imageMetadata no coincide.');
    }

    const existingIdsSet = new Set(existing.images.map((img) => img.id));
    for (const item of existingImages) {
      if (!existingIdsSet.has(item.id)) {
        throw new BadRequestException(`La imagen existente #${item.id} no pertenece a esta propiedad.`);
      }
    }

    const combinedMeta = [
      ...existingImages.map((img) => ({ position: img.position, isMain: img.isMain })),
      ...newImageMetadata,
    ];
    const imageError = validateCombinedImageMetadata(combinedMeta);
    if (imageError) {
      throw new BadRequestException(imageError);
    }

    const imagesToDelete = existing.images.filter((img) => deletedImageIds.includes(img.id));
    const uploaded = await this.cloudinaryService.uploadMultiple(files);

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        if (imagesToDelete.length > 0) {
          await tx.propertyImage.deleteMany({
            where: {
              id: { in: imagesToDelete.map((img) => img.id) },
              propertyId: id,
            },
          });
        }

        for (const img of existingImages) {
          await tx.propertyImage.update({
            where: { id: img.id },
            data: { position: img.position, isMain: img.isMain },
          });
        }

        if (uploaded.length > 0) {
          await tx.propertyImage.createMany({
            data: uploaded.map((img, idx) => ({
              propertyId: id,
              url: img.url,
              cloudinaryPublicId: img.publicId,
              position: newImageMetadata[idx].position,
              isMain: newImageMetadata[idx].isMain,
            })),
          });
        }

        return tx.property.update({
          where: { id },
          data: {
            status: data.status,
            type: data.type,
            category: data.category,
            price: data.price,
            currency: data.currency,
            hidePrice: data.hidePrice,
            isMortgageEligible: data.isMortgageEligible ?? null,
            address: data.address,
            city: data.city,
            neighborhood: data.neighborhood ?? null,
            lat: data.lat,
            lng: data.lng,
            surface: data.surface,
            constructedArea: data.constructedArea ?? null,
            uncoveredSurface: data.uncoveredSurface ?? null,
            semicoveredSurface: data.semicoveredSurface ?? null,
            frontMs: data.frontMs ?? null,
            backgroundMs: data.backgroundMs ?? null,
            bedrooms: data.bedrooms ?? null,
            bathrooms: data.bathrooms ?? null,
            garage: data.garage ?? null,
            floors: data.floors ?? null,
            antiquity: data.antiquity ?? null,
            condition: data.condition ?? null,
            services: data.services,
            description: data.description,
          },
          include: { images: true },
        });
      });

      // Best-effort cleanup de imágenes eliminadas en Cloudinary una vez confirmada la transacción.
      if (imagesToDelete.length > 0) {
        const publicIds = imagesToDelete.map((img) => img.cloudinaryPublicId).filter(Boolean);
        await this.cloudinaryService.deleteMultiple(publicIds).catch((err) => {
          this.logger.warn(`No se pudieron borrar imágenes antiguas en Cloudinary para propiedad ${id}`, err);
        });
      }

      return this.serializeAdminProperty(updated);
    } catch (error) {
      await this.cleanupUploadedImages(uploaded);
      throw error;
    }
  }

  async updateStatus(id: number, rawBody: Record<string, unknown>) {
    const parsed = updateStatusSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.errors[0]?.message ?? 'Estado inválido.');
    }

    const existing = await this.prisma.property.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Propiedad no encontrada.');
    }

    const updated = await this.prisma.property.update({
      where: { id },
      data: { status: parsed.data.status },
      include: { images: true },
    });

    return this.serializeAdminProperty(updated);
  }

  async remove(id: number) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: { images: true },
    });

    if (!property) {
      throw new NotFoundException('Propiedad no encontrada.');
    }

    const publicIds = property.images.map((img) => img.cloudinaryPublicId).filter(Boolean);
    if (publicIds.length > 0) {
      const { failed } = await this.cloudinaryService.deleteMultiple(publicIds);
      if (failed.length > 0) {
        this.logger.error(`DELETE propiedad ${id} abortado por fallo de limpieza en Cloudinary`, {
          failed,
        });
        throw new InternalServerErrorException(
          'No se pudo eliminar la propiedad por un error temporal al borrar las imágenes.',
        );
      }
    }

    await this.prisma.property.delete({ where: { id } });
    return { message: 'Propiedad eliminada.' };
  }

  private validatePropertyBody(rawBody: Record<string, unknown>) {
    try {
      const normalized = parseRawPropertyFormBody(rawBody);
      return adminPropertySchema.parse(normalized);
    } catch (error) {
      if (error instanceof ZodError) {
        throw new BadRequestException({
          message: 'Datos de propiedad inválidos.',
          errors: error.flatten(),
        });
      }
      throw error;
    }
  }

  private parseJsonArray<T>(
    raw: unknown,
    itemSchema: { parse: (v: unknown) => T },
    fieldName: string,
  ): T[] {
    if (typeof raw !== 'string') {
      throw new BadRequestException(`${fieldName} inválido.`);
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error('Not an array');
      }
      return parsed.map((item) => itemSchema.parse(item));
    } catch {
      throw new BadRequestException(`${fieldName} inválido.`);
    }
  }

  private parseDeletedIds(raw: unknown): number[] {
    if (typeof raw !== 'string') return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    } catch {
      throw new BadRequestException('deletedImageIds inválido.');
    }
  }

  private async cleanupUploadedImages(uploaded: UploadedCloudinaryImage[]): Promise<void> {
    if (uploaded.length === 0) return;
    await this.cloudinaryService
      .deleteMultiple(uploaded.map((img) => img.publicId))
      .catch((err) => this.logger.error('Error limpiando imágenes en Cloudinary tras fallo', err));
  }

  private serializeAdminProperty(property: LocalPropertyWithImages) {
    return {
      ...property,
      images: sortPropertyImages(property.images).map((img) => ({
        id: img.id,
        url: img.url,
        position: img.position,
        isMain: img.isMain,
      })),
    };
  }
}
