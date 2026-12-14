import { BadRequestException, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_IMAGE_SIZE, MAX_IMAGES } from './dto/admin-property.dto';

export interface UploadedCloudinaryImage {
  url: string;
  publicId: string;
}

const UPLOAD_CONCURRENCY = 3;
const DELETE_RETRIES = 3;

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly configured: boolean;

  constructor(private readonly configService: ConfigService) {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET');

    this.configured = Boolean(cloudName && apiKey && apiSecret);

    if (this.configured) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
    } else {
      this.logger.warn(
        'Cloudinary no está configurado. Definí CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.',
      );
    }
  }

  private assertConfigured(): void {
    if (!this.configured) {
      throw new InternalServerErrorException(
        'El servicio de almacenamiento de imágenes (Cloudinary) no está configurado.',
      );
    }
  }

  validateFiles(files: Express.Multer.File[]): void {
    if (files.length > MAX_IMAGES) {
      throw new BadRequestException(`No se permiten más de ${MAX_IMAGES} imágenes.`);
    }

    for (const file of files) {
      if (file.size > MAX_IMAGE_SIZE) {
        throw new BadRequestException(
          `La imagen "${file.originalname}" supera el tamaño máximo permitido (5 MB).`,
        );
      }

      const mime = (file.mimetype || '').toLowerCase();
      if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
        throw new BadRequestException(
          `Formato no permitido en "${file.originalname}". Usá JPG, PNG, WebP o HEIC.`,
        );
      }
    }
  }

  async uploadMultiple(
    files: Express.Multer.File[],
    folder = 'agustina-garcia/properties',
  ): Promise<UploadedCloudinaryImage[]> {
    if (files.length === 0) return [];
    this.assertConfigured();
    this.validateFiles(files);

    const results: UploadedCloudinaryImage[] = new Array(files.length);
    const uploadedPublicIds: string[] = [];
    let cursor = 0;

    const worker = async () => {
      while (cursor < files.length) {
        const index = cursor;
        cursor += 1;
        const uploaded = await this.uploadSingle(files[index], folder);
        results[index] = uploaded;
        uploadedPublicIds.push(uploaded.publicId);
      }
    };

    try {
      const workers = Array.from(
        { length: Math.min(UPLOAD_CONCURRENCY, files.length) },
        () => worker(),
      );
      await Promise.all(workers);
      return results;
    } catch (error) {
      if (uploadedPublicIds.length > 0) {
        await this.deleteMultiple(uploadedPublicIds).catch((cleanupErr) => {
          this.logger.error('Error al limpiar imágenes parciales en Cloudinary', cleanupErr);
        });
      }
      throw error;
    }
  }

  private uploadSingle(
    file: Express.Multer.File,
    folder: string,
  ): Promise<UploadedCloudinaryImage> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          format: 'webp',
          transformation: [{ width: 1400, height: 1400, crop: 'limit', quality: 'auto' }],
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result?.secure_url || !result?.public_id) {
            this.logger.error(`Error subiendo imagen ${file.originalname} a Cloudinary`, error);
            return reject(
              new InternalServerErrorException('No se pudo subir una de las imágenes a Cloudinary.'),
            );
          }

          resolve({
            url: result.secure_url,
            publicId: result.public_id,
          });
        },
      );

      stream.end(file.buffer);
    });
  }

  async deleteMultiple(publicIds: string[]): Promise<{ deleted: string[]; failed: string[] }> {
    if (publicIds.length === 0) return { deleted: [], failed: [] };
    this.assertConfigured();

    const deleted: string[] = [];
    const failed: string[] = [];

    for (const publicId of publicIds) {
      let ok = false;
      for (let attempt = 1; attempt <= DELETE_RETRIES; attempt += 1) {
        try {
          const res = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
          if (res.result === 'ok' || res.result === 'not found') {
            ok = true;
            break;
          }
        } catch (error) {
          this.logger.warn(
            `Intento ${attempt}/${DELETE_RETRIES} fallido al borrar ${publicId} en Cloudinary`,
            error,
          );
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 300));
      }

      if (ok) {
        deleted.push(publicId);
      } else {
        failed.push(publicId);
      }
    }

    return { deleted, failed };
  }
}
