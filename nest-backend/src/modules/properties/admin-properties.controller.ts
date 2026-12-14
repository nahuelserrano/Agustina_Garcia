import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MAX_IMAGE_SIZE, MAX_IMAGES } from './dto/admin-property.dto';
import { GeocodingService } from './geocoding.service';
import { AdminPublicationView, LocalPropertiesService } from './local-properties.service';
import { PropertiesService } from './properties.service';

const imageUploadInterceptor = FilesInterceptor('images', MAX_IMAGES, {
  storage: memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: MAX_IMAGES,
  },
});

@Controller('admin/properties')
@UseGuards(JwtAuthGuard)
export class AdminPropertiesController {
  constructor(
    private readonly localPropertiesService: LocalPropertiesService,
    private readonly geocodingService: GeocodingService,
    private readonly propertiesService: PropertiesService,
  ) {}

  @Get('stats')
  async getStats(): Promise<{ tandilPropCount: number }> {
    const tandilPropCount = await this.propertiesService.getTandilPropCount();
    return { tandilPropCount };
  }

  @Get('cities')
  searchCities(@Query('q') q = '') {
    return this.geocodingService.searchCities(q);
  }

  @Get('geocode')
  geocode(@Query('address') address = '', @Query('city') city = 'Tandil') {
    return this.geocodingService.geocodeAddress(address, city);
  }

  @Get()
  findAll(@Query('q') q?: string, @Query('view') view?: AdminPublicationView) {
    return this.localPropertiesService.findAllAdmin({ q, view });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.localPropertiesService.findOneAdmin(id);
  }

  @Post()
  @UseInterceptors(imageUploadInterceptor)
  create(
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: Express.Multer.File[] = [],
  ) {
    return this.localPropertiesService.create(body, files);
  }

  @Put(':id')
  @UseInterceptors(imageUploadInterceptor)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: Express.Multer.File[] = [],
  ) {
    return this.localPropertiesService.update(id, body, files);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.localPropertiesService.updateStatus(id, body);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.localPropertiesService.remove(id);
  }
}
