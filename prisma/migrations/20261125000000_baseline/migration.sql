-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "public"."StatusType" AS ENUM ('ACTIVE', 'NON_ACTIVE');

-- CreateTable
CREATE TABLE "public"."users" (
    "id" SERIAL NOT NULL,
    "chat_id" TEXT,
    "name" TEXT,
    "last_message" TEXT,
    "is_block" BOOLEAN NOT NULL DEFAULT false,
    "phone_number" TEXT,
    "photo" TEXT,
    "lang" TEXT,
    "is_online" BOOLEAN,
    "socket_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "switch_ticket_id" INTEGER,
    "action" JSONB,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."categories" (
    "id" SERIAL NOT NULL,
    "name" JSONB,
    "color" TEXT,
    "status" "public"."StatusType",

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."tickets" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "category_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "request_close" BOOLEAN NOT NULL DEFAULT false,
    "operator_id" INTEGER,
    "rate" INTEGER,
    "last_request_user" TEXT,
    "last_message_id" INTEGER,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "lang" VARCHAR(2),

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."operators" (
    "id" SERIAL NOT NULL,
    "first_name" TEXT,
    "last_name" TEXT,
    "login" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "user_id" INTEGER,
    "socket_id" TEXT,
    "lang" TEXT DEFAULT 'uz',
    "image" TEXT,
    "created_at" TIMESTAMP(5) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ticket_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "operators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."operators_config" (
    "id" SERIAL NOT NULL,
    "selected_users" JSONB[],
    "operator_id" INTEGER NOT NULL,
    "filters" JSONB NOT NULL,

    CONSTRAINT "operators_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ticket_config" (
    "id" SERIAL NOT NULL,
    "filters" JSONB NOT NULL,
    "ticket_id" INTEGER NOT NULL,

    CONSTRAINT "ticket_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."messages" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "operator_id" INTEGER,
    "created_at" TIMESTAMP(5) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_answer" INTEGER NOT NULL,
    "content_type" TEXT NOT NULL,
    "bot_id" BIGINT,
    "is_ready" BOOLEAN NOT NULL DEFAULT false,
    "ticket_id" INTEGER NOT NULL,
    "message" JSONB,
    "deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_chat_id_key" ON "public"."users"("chat_id");

-- CreateIndex
CREATE UNIQUE INDEX "operators_config_operator_id_key" ON "public"."operators_config"("operator_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_config_ticket_id_key" ON "public"."ticket_config"("ticket_id");

-- AddForeignKey
ALTER TABLE "public"."tickets" ADD CONSTRAINT "tickets_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tickets" ADD CONSTRAINT "tickets_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "public"."operators"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."tickets" ADD CONSTRAINT "tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."operators_config" ADD CONSTRAINT "operators_config_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "public"."operators"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ticket_config" ADD CONSTRAINT "ticket_config_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."messages" ADD CONSTRAINT "messages_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "public"."operators"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."messages" ADD CONSTRAINT "messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."messages" ADD CONSTRAINT "messages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
