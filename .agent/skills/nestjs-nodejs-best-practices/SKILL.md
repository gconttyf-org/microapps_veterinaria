---
name: nestjs-nodejs-best-practices
description: >-
  Use when creating, refactoring, or reviewing code in Node.js, NestJS,
  TypeScript, and Prisma 7 projects. Triggers when asked to create modules,
  controllers, services, DTOs, endpoints, unit tests, or review architecture
  and production best practices in NestJS/Node.js.
---

# NestJS + Node.js + TypeScript + Prisma 7 Best Practices

Follow these rules when building, refactoring, or reviewing backend code in NestJS + Node.js + TypeScript + Prisma 7.

## 1. Arquitectura y estructura de carpetas

- **Modularidad por dominio (Feature Modules)**:
  - Organiza el código en módulos de negocio cohesivos (ej. `src/modules/users/`, `src/modules/orders/`), manteniendo `AppModule` limpio solo como módulo raíz de ensamblaje e infraestructura global.
  - Exporta únicamente los providers que otros módulos necesiten consumir explícitamente.
- **Separación estricta de responsabilidades**:
  - **Controllers (`*.controller.ts`)**: Solo manejan capa HTTP (rutas, parámetros, códigos de estado, serialización y validación de entrada/salida). Prohibido incluir lógica de negocio o consultas Prisma directas.
  - **Services (`*.service.ts`)**: Contienen la lógica de negocio, orquestación de casos de uso y reglas de dominio.
  - **Repositories / `PrismaService`**: Encapsulan el acceso a datos y consultas Prisma; no mezcles detalles de transporte HTTP en la capa de datos.
- **Configuración tipada y validada**:
  - Usa `@nestjs/config` (`ConfigModule.forRoot({ isGlobal: true, validate })`) con validación estricta de variables de entorno al arranque (por ejemplo con Zod, `class-validator` o Joi) para fallar rápido (*fail-fast*) si falta una variable crítica.

## 2. TypeScript y Node.js moderno

- **Tipado estricto (`strict: true`)**:
  - Prohibido usar `any`. Usa `unknown` con *type guards* o interfaces/tipos explícitos.
  - Define tipos de retorno explícitos en métodos públicos de controllers, services y repositories.
- **Asincronía y rendimiento en Node.js**:
  - Usa `async/await` de forma consistente con manejo explícito de errores (`try/catch` o propagación controlada).
  - Evita operaciones síncronas bloqueantes en el *event loop* (ej. `fs.readFileSync`, hashing síncrono en rutas de petición, bucles CPU-bound).
- **Imports y código limpio**:
  - Usa imports limpios y ordenados (sin imports circulares entre módulos; si es inevitable, replantea los límites del dominio antes de recurrir a `forwardRef`).

## 3. Validación, DTOs y Seguridad

- **`ValidationPipe` global obligatorio**:
  - Configura en `main.ts`:
    ```ts
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    ```
- **DTOs separados y seguros**:
  - Separa explícitamente `Create*Dto`, `Update*Dto` (usando `PartialType(Create*Dto)` de `@nestjs/mapped-types` o `@nestjs/swagger`) y `Response*Dto`.
  - **Nunca** expongas entidades crudas de base de datos ni campos sensibles (`passwordHash`, tokens, secretos internos) directamente en las respuestas HTTP.
- **Manejo centralizado de errores**:
  - Usa un `ExceptionFilter` global para estandarizar el formato de error HTTP y evitar filtrar *stack traces* o detalles internos en producción.
  - Lanza siempre excepciones HTTP estándar de NestJS (`BadRequestException`, `NotFoundException`, `ConflictException`, `UnauthorizedException`, `ForbiddenException`, etc.).

## 4. Prisma 7 y Base de Datos

- **`PrismaService` compartido y transacciones**:
  - Inyecta `PrismaService` desde un `PrismaModule` compartido (`@Global()` o importado explícitamente).
  - Usa `this.prisma.$transaction(async (tx) => { ... })` para cualquier operación compuesta que deba ser atómica.
- **Consultas eficientes**:
  - Evita consultas **N+1** (no hagas queries dentro de bucles `for`/`map`; usa `include`, `in`, o consultas agrupadas).
  - Selecciona únicamente los campos necesarios usando `select` o `include` acotados.
- **Mapeo de errores de Prisma**:
  - Captura y mapea códigos conocidos de `Prisma.PrismaClientKnownRequestError` a excepciones HTTP de NestJS:
    - `P2002` (violación de unicidad) → `ConflictException`
    - `P2025` (registro no encontrado) → `NotFoundException`
    - `P2003` (clave foránea inválida) → `BadRequestException`

## 5. Testing y Calidad

- **Tests unitarios aislados**:
  - Escribe tests unitarios con Jest o Vitest usando `Test.createTestingModule` y mockeando dependencias externas (`PrismaService`, clientes HTTP, colas).
  - Cubre casos felices, validaciones de borde y manejo de errores/excepciones.
- **Logging estructurado**:
  - Usa el `Logger` nativo de NestJS (`private readonly logger = new Logger(MyService.name)`) con contexto claro. **Prohibido** dejar `console.log` / `console.error`.
- **Checklist de verificación antes de finalizar cualquier tarea**:
  1. [ ] ¿Los módulos están separados por dominio y sin lógica de negocio en controllers?
  2. [ ] ¿Cero usos de `any` y retornos públicos tipados?
  3. [ ] ¿DTOs validados con `whitelist` / `forbidNonWhitelisted` y sin exponer campos sensibles?
  4. [ ] ¿Consultas Prisma sin N+1, con `select`/`include` acotados y errores `P2002`/`P2025` mapeados?
  5. [ ] ¿Tests unitarios pasando (`npm test`), lint/typecheck limpios y sin `console.log`?
