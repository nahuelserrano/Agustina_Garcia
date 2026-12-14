import { HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import {
  CurrencyEnum as PrismaCurrencyEnum,
  OperationEnum,
  PropertyStatusEnum,
  PropertyTypeEnum,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PropertiesService } from './properties.service';
import { GetPropertiesQueryDto, CurrencyEnum } from './dto/properties.dto';
import {
  adminPropertySchema,
  parseRawPropertyFormBody,
  validateCombinedImageMetadata,
} from './dto/admin-property.dto';
import { parseLocalId, toPublicLocalId } from './property.mapper';

describe('PropertiesService (merge local + TandilProp)', () => {
  const mockLocalProperty = {
    id: 7,
    slug: 'casa-venta-belgrano-800-tandil-abc123',
    status: PropertyStatusEnum.disponible,
    type: PropertyTypeEnum.casa,
    category: OperationEnum.venta,
    price: 150000,
    currency: PrismaCurrencyEnum.USD,
    hidePrice: false,
    isMortgageEligible: true,
    address: 'Belgrano 800',
    city: 'Tandil',
    neighborhood: 'Centro',
    lat: -37.3217,
    lng: -59.1332,
    surface: 220,
    constructedArea: 140,
    uncoveredSurface: null,
    semicoveredSurface: null,
    frontMs: null,
    backgroundMs: null,
    bedrooms: 3,
    bathrooms: 2,
    garage: 1,
    floors: 1,
    antiquity: 10,
    condition: null,
    services: [],
    description: 'Casa luminosa en el centro de Tandil.',
    publishedAt: new Date('2026-12-10T12:00:00.000Z'),
    createdAt: new Date('2026-12-10T12:00:00.000Z'),
    updatedAt: new Date('2026-12-10T12:00:00.000Z'),
    images: [
      {
        id: 1,
        propertyId: 7,
        url: 'https://res.cloudinary.com/demo/image/upload/v1/second.webp',
        cloudinaryPublicId: 'p/2',
        position: 1,
        isMain: false,
      },
      {
        id: 2,
        propertyId: 7,
        url: 'https://res.cloudinary.com/demo/image/upload/v1/main.webp',
        cloudinaryPublicId: 'p/1',
        position: 0,
        isMain: true,
      },
    ],
  };

  const mockRemoteProperty = {
    id: '42',
    slug: 'depto-tandilprop-42',
    title: 'Mitre 500, Tandil',
    description: 'Depto en TandilProp',
    operation: 'venta',
    propertyType: 'departamento',
    price: { currency: CurrencyEnum.USD, amount: 90000, hidden: false },
    location: { city: 'Tandil', address: 'Mitre 500' },
    features: { bedrooms: 2, bathrooms: 1, totalSurface: 65 },
    images: ['https://cdn.tandilprop.com.ar/42.webp'],
    publishedAt: '2026-12-08T12:00:00.000Z',
  };

  function buildService(options?: { remoteFails?: boolean }) {
    const httpService = {
      get: jest.fn((url: string) => {
        if (options?.remoteFails) {
          return throwError(() => new Error('Network error'));
        }
        if (url.endsWith('/property-types')) {
          return of({ data: { types: ['departamento', 'lote'] } });
        }
        if (url.endsWith('/properties/42')) {
          return of({ data: mockRemoteProperty });
        }
        return of({
          data: {
            items: [mockRemoteProperty],
            pagination: { page: 1, pageSize: 50, total: 1, totalPages: 1 },
          },
        });
      }),
    } as unknown as HttpService;

    const configService = {
      get: jest.fn((key: string, fallback?: string) => {
        if (key === 'TANDILPROP_API_URL') return 'https://www.tandilprop.com.ar';
        if (key === 'INMOBILIARIA_SLUG') return 'agustina-garcia';
        return fallback;
      }),
    } as unknown as ConfigService;

    const prisma = {
      property: {
        findMany: jest.fn().mockResolvedValue([mockLocalProperty]),
        findFirst: jest.fn().mockResolvedValue(mockLocalProperty),
      },
    } as unknown as PrismaService;

    return {
      service: new PropertiesService(httpService, configService, prisma),
      prisma,
      httpService,
    };
  }

  it('merges local and TandilProp properties ordered by publishedAt DESC', async () => {
    const { service } = buildService();
    const query = new GetPropertiesQueryDto();
    const result = await service.findAll(query);

    expect(result.pagination.total).toBe(2);
    expect(result.items.map((item) => item.id)).toEqual(['local-7', '42']);
    // Main image is sorted first
    expect(result.items[0].images[0]).toBe('https://res.cloudinary.com/demo/image/upload/v1/main.webp');
  });

  it('returns local properties gracefully if TandilProp is unavailable', async () => {
    const { service } = buildService({ remoteFails: true });
    const result = await service.findAll(new GetPropertiesQueryDto());

    expect(result.pagination.total).toBe(1);
    expect(result.items[0].id).toBe('local-7');
  });

  it('routes findOne to Postgres for local-* IDs and TandilProp for numeric IDs', async () => {
    const { service, prisma, httpService } = buildService();

    const local = await service.findOne(toPublicLocalId(7));
    expect(local.id).toBe('local-7');
    expect(prisma.property.findFirst).toHaveBeenCalledTimes(1);
    expect(httpService.get).not.toHaveBeenCalled();

    const remote = await service.findOne('42');
    expect(remote.id).toBe('42');
    expect(httpService.get).toHaveBeenCalledTimes(1);
  });

  it('throws 404 when a local property is not found', async () => {
    const { service, prisma } = buildService();
    (prisma.property.findFirst as jest.Mock).mockResolvedValueOnce(null);

    await expect(service.findOne('local-999')).rejects.toThrow(
      new HttpException('Propiedad no encontrada', HttpStatus.NOT_FOUND),
    );
  });

  it('unions and deduplicates property types from local DB and TandilProp', async () => {
    const { service, prisma } = buildService();
    (prisma.property.findMany as jest.Mock).mockResolvedValueOnce([
      { type: PropertyTypeEnum.casa },
      { type: PropertyTypeEnum.departamento },
    ]);

    const res = await service.getPropertyTypes();
    expect(res.types).toEqual(['casa', 'departamento', 'lote']);
  });
});

describe('Admin property validation & helpers', () => {
  it('parses local IDs safely', () => {
    expect(parseLocalId('local-12')).toBe(12);
    expect(parseLocalId('42')).toBeNull();
    expect(parseLocalId('local-abc')).toBeNull();
  });

  it('normalizes departamento total surface from covered + semi + uncovered', () => {
    const parsed = parseRawPropertyFormBody({
      type: 'departamento',
      category: 'venta',
      price: '95000',
      currency: 'USD',
      address: 'San Martín 450',
      city: 'Tandil',
      lat: '-37.32',
      lng: '-59.13',
      constructedArea: '60',
      semicoveredSurface: '5',
      uncoveredSurface: '10',
      bedrooms: '1',
      bathrooms: '1',
      condition: 'excelente',
      description: 'Departamento céntrico muy luminoso con balcón.',
    });

    const validated = adminPropertySchema.parse(parsed);
    expect(validated.surface).toBe(75);
    expect(validated.constructedArea).toBe(60);
  });

  it('validates image metadata rules (1 main, consecutive positions)', () => {
    expect(
      validateCombinedImageMetadata([
        { position: 0, isMain: true },
        { position: 1, isMain: false },
      ]),
    ).toBeNull();

    expect(
      validateCombinedImageMetadata([
        { position: 0, isMain: false },
        { position: 1, isMain: false },
      ]),
    ).toMatch(/principal/i);
  });
});
