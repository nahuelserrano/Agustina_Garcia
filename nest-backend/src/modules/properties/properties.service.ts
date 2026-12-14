import { Injectable, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { CurrencyEnum as PrismaCurrencyEnum, OperationEnum, Prisma, PropertyTypeEnum } from '@prisma/client';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';
import { PrismaService } from '../../prisma/prisma.service';
import {
  GetPropertiesQueryDto,
  PublicPropertyDto,
  PropertyTypesResponse,
  PaginatedPropertiesResponse,
} from './dto/properties.dto';
import {
  ACTIVE_PROPERTY_STATUSES,
  mapLocalPropertyToPublicDto,
  parseLocalId,
} from './property.mapper';

interface TandilPropCacheEntry {
  items: PublicPropertyDto[];
  expiresAt: number;
}

const TANDILPROP_CACHE_TTL_MS = 60_000;
const TANDILPROP_MAX_PAGES_FETCH = 4;

@Injectable()
export class PropertiesService {
  private readonly logger = new Logger(PropertiesService.name);
  private readonly baseUrl: string;
  private readonly slug: string;
  private readonly tandilPropCache = new Map<string, TandilPropCacheEntry>();

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.baseUrl = this.configService.get<string>(
      'TANDILPROP_API_URL',
      'https://www.tandilprop.com.ar',
    );
    this.slug = this.configService.get<string>('INMOBILIARIA_SLUG', '');
    this.logger.log('Variables de entorno cargadas', {
      baseUrl: this.baseUrl,
      slug: this.slug,
    });
  }

  async findAll(query: GetPropertiesQueryDto): Promise<PaginatedPropertiesResponse> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;

    const [localResult, remoteResult] = await Promise.allSettled([
      this.findLocalPublicProperties(query),
      this.fetchAllTandilPropMatches(query),
    ]);

    const localItems = localResult.status === 'fulfilled' ? localResult.value : [];
    const remoteItems = remoteResult.status === 'fulfilled' ? remoteResult.value : [];

    if (localResult.status === 'rejected') {
      this.logger.error('Error al consultar propiedades locales en PostgreSQL', localResult.reason);
    }
    if (remoteResult.status === 'rejected') {
      this.logger.error('Error al consultar listado en TandilProp', remoteResult.reason);
    }

    if (localResult.status === 'rejected' && remoteResult.status === 'rejected') {
      this.handleHttpError(remoteResult.reason);
    }

    const merged = [...localItems, ...remoteItems].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );

    const total = merged.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;
    const items = merged.slice(start, start + pageSize);

    return {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
      },
    };
  }

  async findOne(id: string): Promise<PublicPropertyDto> {
    const localId = parseLocalId(id);
    if (localId !== null) {
      const property = await this.prisma.property.findFirst({
        where: {
          id: localId,
          status: { in: ACTIVE_PROPERTY_STATUSES },
        },
        include: { images: true },
      });

      if (!property) {
        throw new HttpException('Propiedad no encontrada', HttpStatus.NOT_FOUND);
      }

      return mapLocalPropertyToPublicDto(property);
    }

    try {
      const url = `${this.baseUrl}/api/public/inmobiliarias/${this.slug}/properties/${id}`;

      const response = await firstValueFrom(
        this.httpService.get<PublicPropertyDto>(url, {
          headers: { Accept: 'application/json' },
        }),
      );

      return response.data;
    } catch (error) {
      this.logger.error(`Error al consultar propiedad ${id} en TandilProp`, error);
      this.handleHttpError(error);
    }
  }

  async getTandilPropCount(): Promise<number> {
    if (!this.slug) return 0;

    const emptyCacheKey = JSON.stringify({
      operacion: undefined,
      tipo: undefined,
      minValue: undefined,
      maxValue: undefined,
      currency: undefined,
      bedrooms: undefined,
      bathrooms: undefined,
      garage: undefined,
    });
    const cached = this.tandilPropCache.get(emptyCacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.items.length;
    }

    try {
      const url = `${this.baseUrl}/api/public/inmobiliarias/${this.slug}/properties`;
      const response = await firstValueFrom(
        this.httpService.get<PaginatedPropertiesResponse>(url, {
          params: { page: 1, pageSize: 1 },
          headers: { Accept: 'application/json' },
        }),
      );
      return response.data.pagination?.total ?? response.data.items?.length ?? 0;
    } catch (error) {
      this.logger.error('Error al consultar cantidad de propiedades en TandilProp', error);
      return 0;
    }
  }

  async getPropertyTypes(): Promise<PropertyTypesResponse> {
    const [localResult, remoteResult] = await Promise.allSettled([
      this.prisma.property.findMany({
        where: { status: { in: ACTIVE_PROPERTY_STATUSES } },
        select: { type: true },
        distinct: ['type'],
      }),
      this.fetchTandilPropTypes(),
    ]);

    const typesSet = new Set<string>();

    if (localResult.status === 'fulfilled') {
      for (const row of localResult.value) {
        typesSet.add(row.type);
      }
    } else {
      this.logger.error('Error al consultar tipos de propiedad locales', localResult.reason);
    }

    if (remoteResult.status === 'fulfilled') {
      for (const type of remoteResult.value) {
        typesSet.add(type);
      }
    } else {
      this.logger.error('Error al consultar tipos de propiedad en TandilProp', remoteResult.reason);
    }

    if (localResult.status === 'rejected' && remoteResult.status === 'rejected') {
      this.handleHttpError(remoteResult.reason);
    }

    return { types: Array.from(typesSet).sort() };
  }

  private async findLocalPublicProperties(
    query: GetPropertiesQueryDto,
  ): Promise<PublicPropertyDto[]> {
    const where: Prisma.PropertyWhereInput = {
      status: { in: ACTIVE_PROPERTY_STATUSES },
    };

    if (query.operacion && Object.values(OperationEnum).includes(query.operacion as OperationEnum)) {
      where.category = query.operacion as OperationEnum;
    }

    if (query.tipo && Object.values(PropertyTypeEnum).includes(query.tipo as PropertyTypeEnum)) {
      where.type = query.tipo as PropertyTypeEnum;
    }

    if (query.currency) {
      where.currency = query.currency as unknown as PrismaCurrencyEnum;
    }

    if (query.minValue !== undefined || query.maxValue !== undefined) {
      where.hidePrice = false;
      where.price = {
        ...(query.minValue !== undefined ? { gte: query.minValue } : {}),
        ...(query.maxValue !== undefined ? { lte: query.maxValue } : {}),
      };
    }

    if (query.bedrooms === '1') where.bedrooms = 1;
    else if (query.bedrooms === '2') where.bedrooms = 2;
    else if (query.bedrooms === '3plus') where.bedrooms = { gte: 3 };

    if (query.bathrooms === '1') where.bathrooms = 1;
    else if (query.bathrooms === '2') where.bathrooms = 2;
    else if (query.bathrooms === '3plus') where.bathrooms = { gte: 3 };

    if (query.garage === 'true') {
      where.garage = { gt: 0 };
    } else if (query.garage === 'false') {
      where.OR = [{ garage: null }, { garage: 0 }];
    }

    const properties = await this.prisma.property.findMany({
      where,
      include: { images: true },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
    });

    return properties.map(mapLocalPropertyToPublicDto);
  }

  private async fetchAllTandilPropMatches(
    query: GetPropertiesQueryDto,
  ): Promise<PublicPropertyDto[]> {
    if (!this.slug) return [];

    const filterParams: Record<string, unknown> = {
      operacion: query.operacion,
      tipo: query.tipo,
      minValue: query.minValue,
      maxValue: query.maxValue,
      currency: query.currency,
      bedrooms: query.bedrooms,
      bathrooms: query.bathrooms,
      garage: query.garage,
    };

    const cacheKey = JSON.stringify(filterParams);
    const cached = this.tandilPropCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.items;
    }

    const url = `${this.baseUrl}/api/public/inmobiliarias/${this.slug}/properties`;
    const firstResponse = await firstValueFrom(
      this.httpService.get<PaginatedPropertiesResponse>(url, {
        params: { ...filterParams, page: 1, pageSize: 50 },
        headers: { Accept: 'application/json' },
      }),
    );

    const allItems = [...(firstResponse.data.items ?? [])];
    const totalPages = Math.min(
      firstResponse.data.pagination?.totalPages ?? 1,
      TANDILPROP_MAX_PAGES_FETCH,
    );

    if (totalPages > 1) {
      const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
      const responses = await Promise.all(
        remainingPages.map((pageNum) =>
          firstValueFrom(
            this.httpService.get<PaginatedPropertiesResponse>(url, {
              params: { ...filterParams, page: pageNum, pageSize: 50 },
              headers: { Accept: 'application/json' },
            }),
          ),
        ),
      );
      for (const res of responses) {
        allItems.push(...(res.data.items ?? []));
      }
    }

    this.tandilPropCache.set(cacheKey, {
      items: allItems,
      expiresAt: Date.now() + TANDILPROP_CACHE_TTL_MS,
    });

    return allItems;
  }

  private async fetchTandilPropTypes(): Promise<string[]> {
    if (!this.slug) return [];

    const url = `${this.baseUrl}/api/public/inmobiliarias/${this.slug}/property-types`;
    const response = await firstValueFrom(
      this.httpService.get<PropertyTypesResponse>(url, {
        headers: { Accept: 'application/json' },
      }),
    );

    return response.data.types ?? [];
  }

  private handleHttpError(error: unknown): never {
    if (error instanceof AxiosError && error.response) {
      const status = error.response.status;
      const data = error.response.data;

      if (status === HttpStatus.NOT_FOUND) {
        throw new HttpException(
          data?.message || 'Propiedad o inmobiliaria no encontrada',
          HttpStatus.NOT_FOUND,
        );
      }
      if (status === HttpStatus.BAD_REQUEST) {
        throw new HttpException(
          data || 'Parámetros de consulta inválidos',
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    throw new HttpException(
      'Error al comunicarse con la API de TandilProp',
      HttpStatus.BAD_GATEWAY,
    );
  }
}
