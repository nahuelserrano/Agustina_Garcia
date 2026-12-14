import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AuthModule } from '../auth/auth.module';
import { AdminPropertiesController } from './admin-properties.controller';
import { CloudinaryService } from './cloudinary.service';
import { GeocodingService } from './geocoding.service';
import { LocalPropertiesService } from './local-properties.service';
import { PropertiesController } from './properties.controller';
import { PropertiesService } from './properties.service';

@Module({
  imports: [HttpModule, AuthModule],
  controllers: [PropertiesController, AdminPropertiesController],
  providers: [
    PropertiesService,
    LocalPropertiesService,
    CloudinaryService,
    GeocodingService,
  ],
})
export class PropertiesModule {}
