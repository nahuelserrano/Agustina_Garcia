-- CreateEnum
CREATE TYPE "property_type_enum" AS ENUM ('casa', 'departamento', 'campo', 'local_comercial', 'lote', 'quinta', 'galpon', 'cabanas_hoteles_otros', 'fondo_comercio', 'cochera');

-- CreateEnum
CREATE TYPE "operation_enum" AS ENUM ('venta', 'alquiler', 'alquiler_temporario');

-- CreateEnum
CREATE TYPE "currency_enum" AS ENUM ('USD', 'ARS');

-- CreateEnum
CREATE TYPE "property_status_enum" AS ENUM ('disponible', 'reservada', 'retasada', 'vendida', 'alquilada');

-- CreateEnum
CREATE TYPE "property_condition_enum" AS ENUM ('a_estrenar', 'excelente', 'muy_bueno', 'bueno', 'regular', 'a_refaccionar', 'a_demoler');

-- CreateEnum
CREATE TYPE "service_enum" AS ENUM ('agua', 'luz', 'gas', 'internet', 'cloacas');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "properties" (
    "id" SERIAL NOT NULL,
    "slug" VARCHAR(255) NOT NULL,
    "status" "property_status_enum" NOT NULL DEFAULT 'disponible',
    "type" "property_type_enum" NOT NULL,
    "category" "operation_enum" NOT NULL,
    "price" INTEGER NOT NULL,
    "currency" "currency_enum" NOT NULL DEFAULT 'USD',
    "hide_price" BOOLEAN NOT NULL DEFAULT false,
    "is_mortgage_eligible" BOOLEAN,
    "address" VARCHAR(255) NOT NULL,
    "city" VARCHAR(120) NOT NULL DEFAULT 'Tandil',
    "neighborhood" VARCHAR(150),
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "surface" INTEGER NOT NULL,
    "constructed_area" INTEGER,
    "uncovered_surface" INTEGER,
    "semicovered_surface" INTEGER,
    "front_ms" DOUBLE PRECISION,
    "background_ms" DOUBLE PRECISION,
    "bedrooms" INTEGER,
    "bathrooms" INTEGER,
    "garage" INTEGER,
    "floors" INTEGER,
    "antiquity" INTEGER,
    "condition" "property_condition_enum",
    "services" "service_enum"[] DEFAULT ARRAY[]::"service_enum"[],
    "description" TEXT NOT NULL,
    "published_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "properties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_images" (
    "id" SERIAL NOT NULL,
    "property_id" INTEGER NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "cloudinary_public_id" VARCHAR(500) NOT NULL,
    "position" INTEGER NOT NULL,
    "is_main" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "property_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "properties_slug_key" ON "properties"("slug");

-- CreateIndex
CREATE INDEX "idx_properties_status_published" ON "properties"("status", "published_at" DESC);

-- CreateIndex
CREATE INDEX "idx_properties_type_category_status" ON "properties"("type", "category", "status");

-- CreateIndex
CREATE INDEX "idx_property_images_property_id" ON "property_images"("property_id");

-- AddForeignKey
ALTER TABLE "property_images" ADD CONSTRAINT "property_images_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;
